package com.trollproject.backend.dto;

import com.trollproject.backend.entity.User;

public record AuthResponse(
		
		boolean success, 
		String token,		
		String refreshToken, 
		UserResponse user

		) {
	
	public static AuthResponse fromEntity(String token, String refreshToken, User user) {
		return new AuthResponse(true, token, refreshToken, UserResponse.fromEntity(user));
	}
}
