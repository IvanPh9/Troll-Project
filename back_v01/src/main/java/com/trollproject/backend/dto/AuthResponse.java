package com.trollproject.backend.dto;

import com.trollproject.backend.entity.User;

public record AuthResponse(
		
		boolean success, 
		String token, 
		UserResponse user
		
		) {
	
	public static AuthResponse fromEntity(String token, User user) {
		return new AuthResponse(true, token, UserResponse.fromEntity(user));
	}
}
