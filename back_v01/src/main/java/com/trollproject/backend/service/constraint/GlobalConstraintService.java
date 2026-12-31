package com.trollproject.backend.service.constraint;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.trollproject.backend.dto.constraint.ConstraintResponse;
import com.trollproject.backend.dto.constraint.CreateConstraintRequest;
import com.trollproject.backend.dto.constraint.UpdateConstraintRequest;
import com.trollproject.backend.entity.constraint.GlobalConstraint;
import com.trollproject.backend.repository.constraint.GlobalConstraintRepository;

import org.springframework.transaction.annotation.Transactional;

@Service
public class GlobalConstraintService {

	private final GlobalConstraintRepository globalConstraintRepository;
	
	public GlobalConstraintService(GlobalConstraintRepository globalConstraintRepository) {
		this.globalConstraintRepository = globalConstraintRepository;
	}
	
	private String normalizeCode(String code) {
		if (code == null || code.isBlank()) {
			throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Constraint code is required");
		}
		return code.trim().toUpperCase();
	}
	
	public List<ConstraintResponse> getAll(){
		List<GlobalConstraint> constraints = globalConstraintRepository.findAllByOrderByConstraintCodeAsc();
		List<ConstraintResponse> response = new ArrayList<ConstraintResponse>();
		
		for (GlobalConstraint constant : constraints) {
			response.add(ConstraintResponse.fromEntity(constant));
		}
		return response;
	}
	
	public ConstraintResponse getByCode(String code) {
		String normalCode = normalizeCode(code);
		GlobalConstraint constraint = globalConstraintRepository.findById(normalCode).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Constraint not found"
        ));
		
		ConstraintResponse response = ConstraintResponse.fromEntity(constraint);
		return response;
	}
	
	@Transactional
	public ConstraintResponse create(CreateConstraintRequest request) {
		String normalCode = normalizeCode(request.constraintCode());
		if (globalConstraintRepository.existsById(normalCode)) {
			throw new ResponseStatusException( HttpStatus.CONFLICT, "Constraint already exists");
		}
		GlobalConstraint constraint = new GlobalConstraint();
		constraint.setConstraintCode(normalCode);
		constraint.setValue(request.value());
		constraint.setUnit(request.unit().trim().toLowerCase());
		constraint.setDescription(request.description().trim());
		
		globalConstraintRepository.save(constraint);
		
		return ConstraintResponse.fromEntity(constraint);
	}
	
	@Transactional
	public ConstraintResponse update(String code, UpdateConstraintRequest request) {
		
		String normalCode = normalizeCode(code);
		GlobalConstraint constraint = globalConstraintRepository.findById(normalCode).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Constraint not found"
        ));
		
		constraint.setValue(request.value());
		
		if (request.unit() != null) {
			if (request.unit().isBlank()) {
				throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Unit must not be blank");
			}
			
			constraint.setUnit(request.unit().trim().toLowerCase());
		}
		
		if (request.description() != null) {
			if (request.description().isBlank()) {
				throw new ResponseStatusException( HttpStatus.BAD_REQUEST, "Description must not be blank");
			}
			
			constraint.setDescription(request.description().trim());
		}
		
		GlobalConstraint saved = globalConstraintRepository.save(constraint);
		
		return ConstraintResponse.fromEntity(saved);
	}
	
	@Transactional
	public void delete(String code) {
		String normalCode = normalizeCode(code);
		
		if (!globalConstraintRepository.existsById(normalCode)) {
			throw new ResponseStatusException( HttpStatus.NOT_FOUND, "Constraint not found");
		}
		
		globalConstraintRepository.deleteById(normalCode);
	}
}
