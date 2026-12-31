package com.trollproject.backend.repository.constraint;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.trollproject.backend.entity.constraint.GlobalConstraint;

public interface GlobalConstraintRepository extends JpaRepository<GlobalConstraint, String>{
	
	List<GlobalConstraint> findAllByOrderByConstraintCodeAsc();
	
}
