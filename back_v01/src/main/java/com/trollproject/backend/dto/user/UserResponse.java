package com.trollproject.backend.dto.user;

import com.trollproject.backend.entity.user.User;

public record UserResponse ( 
		 Integer id
		,String login
		,String firstName
		,String lastName
		,String role
		,String email
		) {
	
	public static UserResponse fromEntity(User user) {
		if (user == null) {
			return null;
		}
		return new UserResponse (
			 user.getId()
			,clean(user.getLogin())
			,clean(user.getFirstName())
			,clean(user.getLastName())
			,clean(user.getAccessLevel()).toLowerCase()
			,clean(user.getEmail())
			);
	}
	
	private static String clean(String value) {
	    return (value == null || value.isBlank()) ? "" : value.trim();
	}
}
