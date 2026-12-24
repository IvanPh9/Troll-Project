package com.trollproject.backend.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.trollproject.backend.dto.CreateUserRequest;
import com.trollproject.backend.dto.UserResponse;
import com.trollproject.backend.entity.User;
import com.trollproject.backend.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {
	
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	
	public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
	    this.userRepository = userRepository;
	    this.passwordEncoder = passwordEncoder;
	}
	
	public List<UserResponse> getAllUsers() {
		List<User> usersFromDB = userRepository.findAll();
		List<UserResponse> result = new ArrayList<>();
		
		for (User user : usersFromDB) {
			result.add(UserResponse.fromEntity(user));
		}
		
		return result;
	}
	
	public UserResponse getById(Integer Id) {
		UserResponse result;
		User findUser = userRepository.findById(Id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
        ));
		result = UserResponse.fromEntity(findUser);
		return result;
	}
	
	@Transactional
	public UserResponse createUser(CreateUserRequest request) {
		String login = request.login().trim();
		String firstName = request.firstName().trim();
		String lastName = request.lastName().trim();
		String email = request.email().trim().toLowerCase();
		String incomingSha256 = request.password().trim().toLowerCase();
		
		if ("admin".equalsIgnoreCase(login) || userRepository.existsByLoginIgnoreCase(login)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Login already exists");
		}
		if (userRepository.existsByEmailIgnoreCase(email)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
		}
		User user = new User();
		user.setLogin(login);
		user.setFirstName(firstName);
		user.setLastName(lastName);
		user.setEmail(email);
		user.setPassword(passwordEncoder.encode(incomingSha256));
		user.setAccessLevel("DISPATCHER");
		User saved = userRepository.save(user);
		UserResponse result = UserResponse.fromEntity(saved);
		return result;
	}
}
