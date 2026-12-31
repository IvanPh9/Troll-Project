package com.trollproject.backend.service.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.dto.auth.AuthMeResponse;
import com.trollproject.backend.dto.auth.AuthResponse;
import com.trollproject.backend.dto.auth.LoginRequest;
import com.trollproject.backend.dto.auth.LogoutRequest;
import com.trollproject.backend.dto.auth.RefreshRequest;
import com.trollproject.backend.dto.auth.RotationResult;
import com.trollproject.backend.entity.user.User;
import com.trollproject.backend.repository.user.UserRepository;

@Service
public class AuthService {
	
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	private final RefreshTokenService refreshTokenService;
	
	public AuthService(
			
			UserRepository userRepository, 
			PasswordEncoder passwordEncoder,
			JwtService jwtService,
			RefreshTokenService refreshTokenService
			
			) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtService = jwtService;
		this.refreshTokenService = refreshTokenService;
	}
	
	public AuthResponse login(LoginRequest request) {
		String login = request.login().trim();
		String sha256 = request.password().trim().toLowerCase();
		
		User user = userRepository.findByLoginIgnoreCase(login).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Incorrect username or password"
        ));
		
		if (!passwordEncoder.matches(sha256, user.getPassword())) {
			throw new ResponseStatusException( HttpStatus.UNAUTHORIZED, "Incorrect username or password");
		}
		
		String token = jwtService.generateAccessToken(user);
		String refreshToken = refreshTokenService.issueForUser(user.getId());
		
		return AuthResponse.fromEntity(token, refreshToken, user);
	}
	
	public AuthMeResponse me(String authHeader) {
		if (authHeader == null || !authHeader.startsWith("Bearer ")) {
			throw new ResponseStatusException( HttpStatus.UNAUTHORIZED, "Missing or invalid Authorization header");
		}
		String token = authHeader.substring(7).trim();
		Integer userId = jwtService.extractValidUserId(token);
		User user = userRepository.findById(userId).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "User not found"
        ));
		return AuthMeResponse.fromEntity(user);
	}
	
	public AuthResponse refresh(RefreshRequest request) {
		RotationResult rotated = refreshTokenService.rotate(request.refreshToken());
		String newAccesToken = jwtService.generateAccessToken(rotated.user());
		return AuthResponse.fromEntity(newAccesToken, rotated.refreshToken(), rotated.user());
	}
	
	public void logout(LogoutRequest request) {
		if (request != null && request.refreshToken() != null) {
			refreshTokenService.revoke(request.refreshToken());
		}
	}
}
