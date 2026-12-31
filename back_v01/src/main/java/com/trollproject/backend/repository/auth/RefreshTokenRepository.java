package com.trollproject.backend.repository.auth;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.trollproject.backend.entity.auth.RefreshToken;

public interface RefreshTokenRepository  extends JpaRepository<RefreshToken, Integer> {
	
	Optional<RefreshToken> findByTokenHash(String tokenHash);
	
	@Modifying
	@Query("UPDATE RefreshToken rt SET rt.revokedAt = :now WHERE"
			+ " rt.userId = :userId AND rt.revokedAt IS NULL")
	int revokeAllActiveByUserId(@Param("userId") Integer userId, @Param("now") Instant now);
}
