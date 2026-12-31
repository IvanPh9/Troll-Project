package com.trollproject.backend.service.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.dto.auth.RotationResult;
import com.trollproject.backend.entity.auth.RefreshToken;
import com.trollproject.backend.entity.user.User;
import com.trollproject.backend.repository.auth.RefreshTokenRepository;
import com.trollproject.backend.repository.user.UserRepository;

import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshTokenService {
	
	private final RefreshTokenRepository refreshTokenRepository;
	private final UserRepository userRepository;
	
	private final long refreshExpirationSeconds;
	
	private static final SecureRandom SECURE_RANDOM = new SecureRandom();
	private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
	
	public RefreshTokenService(
			RefreshTokenRepository refreshTokenRepository,
			UserRepository userRepository,
			@Value("${jwt.refresh-expiration-seconds}") long refreshExpirationSeconds
			) {
		this.refreshTokenRepository = refreshTokenRepository;
		this.userRepository = userRepository;
		this.refreshExpirationSeconds = refreshExpirationSeconds;
	}
	
	private String generateRawToken() {
		byte[] bytes = new byte[32];
		SECURE_RANDOM.nextBytes(bytes);
		return URL_ENCODER.encodeToString(bytes);
	}
	
	private String sha256Hex(String rawToken) {
		try {
			byte[] hashBytes = MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(hashBytes);
		} catch(NoSuchAlgorithmException e ) {
			throw new IllegalStateException();
		}
	}
	
	@Transactional
	public String issueForUser(Integer userId) {
		Instant now = Instant.now();
				
		String rawToken = generateRawToken();
		String tokenHash = sha256Hex(rawToken);
		RefreshToken refreshToken = new RefreshToken();
		refreshToken.setUserId(userId);
		refreshToken.setTokenHash(tokenHash);
		refreshToken.setCreatedAt(now);
		refreshToken.setExpiresAt(now.plusSeconds(refreshExpirationSeconds));
		refreshTokenRepository.save(refreshToken);
		return rawToken;
	}
	
	@Transactional(noRollbackFor = ResponseStatusException.class)
	public RotationResult rotate(String rawRefreshToken) {
		Instant now = Instant.now();
		
		if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
		}
		
		RefreshToken rt = refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken.trim())).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Refresh token not found"
        ));
		
		if (rt.getRevokedAt() != null) {
			refreshTokenRepository.revokeAllActiveByUserId(rt.getUserId(), now);
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
		}
		
		if (!rt.getExpiresAt().isAfter(now)) {
			rt.setRevokedAt(now);
			refreshTokenRepository.save(rt);
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
		}
		
		User user = userRepository.findById(rt.getUserId()).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "User not found"
        ));
		
        rt.setRevokedAt(now);
        refreshTokenRepository.save(rt);
        String nextToken = issueForUser(user.getId());
        
        return new RotationResult(user, nextToken);
		
	}
	
	@Transactional
	public boolean revoke(String rawRefreshToken) {
		Instant now = Instant.now();
		if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
				return false;
		}
			
		RefreshToken rt = refreshTokenRepository.findByTokenHash(sha256Hex(rawRefreshToken.trim())).orElse(null);
		if (rt == null) {
			return false;
		}
		
		if (rt.getRevokedAt() != null) {
			return false;
		}
		
		rt.setRevokedAt(now);
        refreshTokenRepository.save(rt);
			
		return true;
	}
	
	@Transactional
	public boolean revokeAllForUser(Integer userId) {
		refreshTokenRepository.revokeAllActiveByUserId(userId, Instant.now());
		return true;
	}
}
