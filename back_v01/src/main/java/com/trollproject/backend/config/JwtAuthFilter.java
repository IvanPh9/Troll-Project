package com.trollproject.backend.config;

import java.io.IOException;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.trollproject.backend.entity.user.User;
import com.trollproject.backend.repository.user.UserRepository;
import com.trollproject.backend.service.auth.JwtService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
	private final JwtService jwtService;
	private final UserRepository userRepository;
	
	public JwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
		this.jwtService = jwtService;
		this.userRepository = userRepository;
	}
	
	@Override 
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) 
	throws ServletException, IOException {
		String authHeader = request.getHeader("Authorization");
		if (authHeader == null || !authHeader.startsWith("Bearer ")) {
			filterChain.doFilter(request, response);
			return;
		}
		
		String token = authHeader.substring(7).trim();
		
		if (token.isEmpty()) { 
			filterChain.doFilter(request, response); 
			return; 
		}
		
		try {
			
			Integer userId = jwtService.extractValidUserId(token);
			if (userId != null && SecurityContextHolder.getContext().getAuthentication() == null) {
				User user = userRepository.findById(userId).orElse(null);
				if (user != null && user.getAccessLevel() != null) {
					String role = "ROLE_" + user.getAccessLevel().trim().toUpperCase();
					var auth = new UsernamePasswordAuthenticationToken(user.getId(), null, List.of(new SimpleGrantedAuthority(role)));
					SecurityContextHolder.getContext().setAuthentication(auth);
				}
			}
				
		} catch (RuntimeException ex) {
			SecurityContextHolder.clearContext();
		}
		
		filterChain.doFilter(request, response);
	}
}
