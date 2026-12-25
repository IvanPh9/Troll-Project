package com.trollproject.backend.dto;

import com.trollproject.backend.entity.User;

public record AuthMeResponse(
		
		boolean success, 
		UserResponse user
		
		) {
	
	public static AuthMeResponse fromEntity(User user) {
		return new AuthMeResponse(true, UserResponse.fromEntity(user));
	}
}
