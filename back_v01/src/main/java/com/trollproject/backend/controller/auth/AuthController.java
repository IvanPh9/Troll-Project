package com.trollproject.backend.controller.auth;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.trollproject.backend.dto.auth.AuthMeResponse;
import com.trollproject.backend.dto.auth.AuthResponse;
import com.trollproject.backend.dto.auth.LoginRequest;
import com.trollproject.backend.dto.auth.LogoutRequest;
import com.trollproject.backend.dto.auth.RefreshRequest;
import com.trollproject.backend.service.auth.AuthService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final AuthService authService;
	
	public AuthController(AuthService authService) {
		this.authService = authService;
	}
	
	@PostMapping("/login")
	public AuthResponse login(@Valid @RequestBody LoginRequest request) {
		return authService.login(request);
	}
	
	@GetMapping("/me")
	public AuthMeResponse me(@RequestHeader(value = "Authorization", required = false) String authHeader) {
		return authService.me(authHeader);
	} 
	
	@PostMapping("/logout")
	public Map<String, Object> logout(@RequestBody(required = false) LogoutRequest request){
		authService.logout(request);
		return Map.of("success", true, "message", "Logged out successfully");
	}
	
	@PostMapping("/refresh")
	public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
	    return authService.refresh(request);
	}
	
	
}
