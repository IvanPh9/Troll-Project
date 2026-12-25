package com.trollproject.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.dto.AuthMeResponse;
import com.trollproject.backend.dto.AuthResponse;
import com.trollproject.backend.dto.LoginRequest;
import com.trollproject.backend.repository.UserRepository;

import com.trollproject.backend.entity.User;

@Service
public class AuthService {
	
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	
	public AuthService(
			
			UserRepository userRepository, 
			PasswordEncoder passwordEncoder,
			JwtService jwtService
			
			) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtService = jwtService;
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
		
		return AuthResponse.fromEntity(token, user);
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
}
