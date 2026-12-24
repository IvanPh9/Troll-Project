package com.trollproject.backend.controller;

import java.util.Map;
import javax.sql.DataSource;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@CrossOrigin(origins = "*")
public class HealthController {

	private final DataSource dataSource;

	public HealthController(DataSource dataSource) {
		this.dataSource = dataSource;
	}

	@GetMapping({"/api/health", "/health"})
	public Map<String, Object> health() {
		boolean dbConnected = false;
		try (var conn = dataSource.getConnection()) {
			dbConnected = conn.isValid(2);
		} catch (Exception ignored) {
		}
		return Map.of(
			"status", dbConnected ? "ok" : "degraded",
			"service", "back_v01",
			"dbConnected", dbConnected
		);
	}
}
