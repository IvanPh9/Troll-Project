package com.trollproject.backend.dto.auth;

import com.trollproject.backend.dto.user.UserResponse;
import com.trollproject.backend.entity.user.User;

public record AuthMeResponse(
		
		boolean success, 
		UserResponse user
		
		) {
	
	public static AuthMeResponse fromEntity(User user) {
		return new AuthMeResponse(true, UserResponse.fromEntity(user));
	}
}
