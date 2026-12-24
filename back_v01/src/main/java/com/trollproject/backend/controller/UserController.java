package com.trollproject.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.trollproject.backend.service.UserService;

import jakarta.validation.Valid;

import com.trollproject.backend.dto.CreateUserRequest;
import com.trollproject.backend.dto.UpdateUserRequest;
import com.trollproject.backend.dto.UserResponse;

@RestController
@RequestMapping("/api/users")
public class UserController {
	private final UserService userService;
	
	public UserController(UserService userService) {
		this.userService = userService;
	}
	
	@GetMapping
	public List<UserResponse> getAll() {
		return userService.getAllUsers();
	}
	
	@GetMapping("/{id}")
	public UserResponse getById(@PathVariable Integer id) {
		return userService.getById(id);
	}
	
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public UserResponse create(@Valid @RequestBody CreateUserRequest request) {
		return userService.createUser(request);
	}
	
	@PutMapping("/{id}")
	public UserResponse update(@PathVariable Integer id, @Valid @RequestBody UpdateUserRequest request) {
		return userService.updateUser(id, request);
	}
	
	
	@DeleteMapping("/{id}") 
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Integer id) {
		userService.deleteUser(id);
	}
	
}
