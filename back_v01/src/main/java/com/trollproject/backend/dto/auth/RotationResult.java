package com.trollproject.backend.dto.auth;

import com.trollproject.backend.entity.user.User;

public record RotationResult(User user, String refreshToken) {

}
