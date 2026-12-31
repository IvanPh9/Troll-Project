package com.trollproject.backend.service.auth;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.entity.user.User;

import tools.jackson.databind.ObjectMapper;

@Service
public class JwtService {
	
	private static final String HMAC_ALG = "HmacSHA256";
	private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
	private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();
	
	private final byte[] secretBytes;
	private final long expirationSeconds;
	private final ObjectMapper objectMapper;
	
	public JwtService(
			
			@Value("${jwt.secret}") String secret,
			@Value("${jwt.access-expiration-seconds}") long expirationSeconds,
			ObjectMapper objectMapper
			
			) {
		this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
		if (this.secretBytes.length < 32) {
			throw new IllegalStateException("jwt.secret must be at least 32 bytes for HS256");
		}
		this.expirationSeconds = expirationSeconds;
		this.objectMapper = objectMapper;
	}
	
	public String generateAccessToken(User user) {
		long now = Instant.now().getEpochSecond();
		
		Map<String, Object> header = Map.of(
				"alg", "HS256",
				"typ", "JWT"
				
		);
		
		String headerB64 = URL_ENCODER.encodeToString(objectMapper.writeValueAsBytes(header));
		
		String role = user.getAccessLevel() != null ? user.getAccessLevel().toLowerCase() : "";
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("sub", user.getId());
		payload.put("login", user.getLogin());
		payload.put("role", role);
		payload.put("iat", now);
		payload.put("exp", now + expirationSeconds);
		
		String payloadB64 = URL_ENCODER.encodeToString(objectMapper.writeValueAsBytes(payload));
		
		String dataToSign = headerB64 + "." + payloadB64;
		byte[] signatureBytes = sign(dataToSign);
		String signatureB64 = URL_ENCODER.encodeToString(signatureBytes);
		
		
		return dataToSign + "." + signatureB64;
	}
	
	public Integer extractValidUserId(String token) {
		if (token == null || token.isBlank()) {
			throw unauthorized();
		}
		
		String[] parts = token.split("\\.", -1);
		if (parts.length != 3) {
			throw unauthorized();
		}
		
		try {
			byte [] expectedSig = sign(parts[0] + "." + parts[1]);
			byte [] actualSig = URL_DECODER.decode(parts[2]);
			
			if (!MessageDigest.isEqual(expectedSig, actualSig)) {
				throw unauthorized();
			}
			
			byte[] payloadBytes = URL_DECODER.decode(parts[1]);
			Map<?,?> claims = objectMapper.readValue(payloadBytes, Map.class);
			
			Object expObj = claims.get("exp");
			Object subObj = claims.get("sub");
			if (!(expObj instanceof Number expNum) || !(subObj instanceof Number subNum)) {
				throw unauthorized();
			}
			
			if (expNum.longValue() <= Instant.now().getEpochSecond()) {
				throw unauthorized();
			}
			
			return subNum.intValue();
		} catch (ResponseStatusException ex) {
			throw ex;
		} catch (RuntimeException ex) { 
			throw unauthorized();
		}
	}
	
	private byte[] sign(String data) {
		try {
			Mac mac = Mac.getInstance(HMAC_ALG);
			mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
			return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("Failed to sign JWT with HMAC-SHA256", e);
		}
		
	}
	
	private static ResponseStatusException unauthorized() {
		return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired token");
	}
}
