package com.trollproject.backend.dto;

import com.trollproject.backend.entity.User;

public record RotationResult(User user, String refreshToken) {

}
