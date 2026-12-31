package com.trollproject.backend.dto.auth;

import com.trollproject.backend.dto.user.UserResponse;
import com.trollproject.backend.entity.user.User;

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
