package com.trollproject.backend.controller.constraint;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.trollproject.backend.dto.constraint.ConstraintResponse;
import com.trollproject.backend.dto.constraint.CreateConstraintRequest;
import com.trollproject.backend.dto.constraint.UpdateConstraintRequest;
import com.trollproject.backend.service.constraint.GlobalConstraintService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/constraints")
public class GlobalConstraintController {
	
	private final GlobalConstraintService globalConstraintService;
	
	public GlobalConstraintController(GlobalConstraintService globalConstraintService) {
		this.globalConstraintService = globalConstraintService;
	}
	
	@GetMapping
	public List<ConstraintResponse> getAll(){
		return globalConstraintService.getAll();
	}
	
	@GetMapping("/{constraintCode}")
	public ConstraintResponse getByCode(@PathVariable String constraintCode) {
		return globalConstraintService.getByCode(constraintCode);
	}
	
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('ADMIN')")
	public ConstraintResponse create(@Valid @RequestBody CreateConstraintRequest request) {
		return globalConstraintService.create(request);
	}
	
	@PutMapping("/{constraintCode}") 
	@PreAuthorize("hasRole('ADMIN')")
	public ConstraintResponse update(@PathVariable String constraintCode, @Valid @RequestBody UpdateConstraintRequest request) {
		return globalConstraintService.update(constraintCode, request);
	}
	
	@DeleteMapping("/{constraintCode}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	public void delete(@PathVariable String constraintCode) {
		globalConstraintService.delete(constraintCode);
	}
	
}
