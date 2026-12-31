package com.trollproject.backend.repository.user;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.trollproject.backend.entity.user.User;

public interface UserRepository extends JpaRepository<User, Integer> {
    Optional<User> findByLoginIgnoreCase(String login);
    boolean existsByLoginIgnoreCase(String login);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByLoginIgnoreCaseAndIdNot(String login, Integer id);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, Integer id);
}