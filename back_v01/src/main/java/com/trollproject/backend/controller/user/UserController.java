package com.trollproject.backend.controller.user;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.trollproject.backend.dto.user.CreateUserRequest;
import com.trollproject.backend.dto.user.UpdateUserRequest;
import com.trollproject.backend.dto.user.UserResponse;
import com.trollproject.backend.service.user.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/users")
public class UserController {
	private final UserService userService;
	
	public UserController(UserService userService) {
		this.userService = userService;
	}
	
	@GetMapping
	@PreAuthorize("hasRole('ADMIN')")
	public List<UserResponse> getAll() {
		return userService.getAllUsers();
	}
	
	@GetMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN') or #id == authentication.principal")
	public UserResponse getById(@PathVariable Integer id) {
		return userService.getById(id);
	}
	
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)	
	@PreAuthorize("hasRole('ADMIN')")
	public UserResponse create(@Valid @RequestBody CreateUserRequest request) {
		return userService.createUser(request);
	}
	
	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	public UserResponse update(@PathVariable Integer id, @Valid @RequestBody UpdateUserRequest request, @AuthenticationPrincipal Integer currentUserId) {
		return userService.updateUser(id, request, currentUserId);
	}
	
	
	@DeleteMapping("/{id}") 
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	public void delete(@PathVariable Integer id, @AuthenticationPrincipal Integer currentUserId) {
		userService.deleteUser(id, currentUserId);
	}
	
}
