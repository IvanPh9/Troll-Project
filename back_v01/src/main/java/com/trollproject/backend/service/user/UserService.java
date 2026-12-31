package com.trollproject.backend.service.user;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.trollproject.backend.dto.user.CreateUserRequest;
import com.trollproject.backend.dto.user.UpdateUserRequest;
import com.trollproject.backend.dto.user.UserResponse;
import com.trollproject.backend.entity.user.User;
import com.trollproject.backend.repository.user.UserRepository;
import com.trollproject.backend.service.auth.RefreshTokenService;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {
	
	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final RefreshTokenService refreshTokenService;
	
	public UserService(
			UserRepository userRepository, 
			PasswordEncoder passwordEncoder,
			RefreshTokenService refreshTokenService
			
			) {
	    this.userRepository = userRepository;
	    this.passwordEncoder = passwordEncoder;
	    this.refreshTokenService = refreshTokenService;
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
	
	@Transactional
	public UserResponse updateUser(Integer id, UpdateUserRequest request, Integer currentUserId) {
		
		if (id == null || id <=0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect ID provided");
		}
		
		User user = userRepository.findById(id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
        ));
		
		String login = request.login().trim();
		String firstName = request.firstName().trim();
		String lastName = request.lastName().trim();
		String email = request.email().trim().toLowerCase();
		
		if ("admin".equalsIgnoreCase(user.getLogin()) && !login.equalsIgnoreCase("admin")) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "The login is not editable");
		}
		
		if (!"admin".equalsIgnoreCase(user.getLogin()) && "admin".equalsIgnoreCase(login)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Login 'admin' is reserved");
		}
		
		if (userRepository.existsByLoginIgnoreCaseAndIdNot(login, id)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Login already exists");
		}
		
		if (userRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
		}
		
		
		boolean isSelf = currentUserId != null && id.equals(currentUserId);
		boolean changingPassword = request.password() != null && !request.password().isBlank();
		boolean changingLogin = !login.equalsIgnoreCase(user.getLogin());
		boolean hasCurrentPassword = request.currentPassword() != null && !request.currentPassword().isBlank();
		
		boolean mustVerifyCurrent = (isSelf && (changingPassword || changingLogin) || (changingPassword && hasCurrentPassword));
		
		if (mustVerifyCurrent) {
			if(!hasCurrentPassword || !passwordEncoder.matches(request.currentPassword().trim().toLowerCase(), user.getPassword())) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Current password is incorrect");
			}
		}
		if (changingPassword) {
			refreshTokenService.revokeAllForUser(id);
			user.setPassword(passwordEncoder.encode(request.password().trim().toLowerCase()));
		}
		    

		user.setLogin(login);
		user.setFirstName(firstName);
		user.setLastName(lastName);
		user.setEmail(email);
		
		User saved = userRepository.save(user);
		
		UserResponse result = UserResponse.fromEntity(saved);
		return result;
	}
	
	@Transactional
	public void deleteUser(Integer id, Integer currentUserId) {
		if (id == null || id <=0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect ID provided");
		}
		
		User target = userRepository.findById(id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
        ));
		
		if ("ADMIN".equalsIgnoreCase(target.getAccessLevel())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "It is not possible to delete a user");
		}
		
		if (currentUserId != null && target.getId().equals(currentUserId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete your own account");
		}
		
		userRepository.delete(target);
		
	}
}
