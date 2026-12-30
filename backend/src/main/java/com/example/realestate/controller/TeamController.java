package com.example.realestate.controller;

import com.example.realestate.dao.TeamMemberRepository;
import com.example.realestate.entity.TeamMember;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api")
public class TeamController {

    public record TeamMemberRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Size(max = 100) String designation,
        @Size(max = 500) @Pattern(regexp = "^$|^/api/project-images/[\\w.-]+$", message = "upload the photo again") String photoUrl,
        @Size(max = 500) String bio,
        @Min(0) @Max(999) int displayOrder) {}

    private final TeamMemberRepository members;

    public TeamController(TeamMemberRepository members) {
        this.members = members;
    }

    @GetMapping({"/public/team", "/team"})
    public List<TeamMember> list() {
        return members.findAllByOrderByDisplayOrderAscIdAsc();
    }

    @PostMapping("/team")
    public TeamMember add(@Valid @RequestBody TeamMemberRequest request) {
        return save(new TeamMember(), request);
    }

    @PutMapping("/team/{id}")
    public TeamMember update(@PathVariable Long id, @Valid @RequestBody TeamMemberRequest request) {
        return save(find(id), request);
    }

    @DeleteMapping("/team/{id}")
    public void delete(@PathVariable Long id) {
        members.delete(find(id));
    }

    private TeamMember find(Long id) {
        return members.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team member not found."));
    }

    private TeamMember save(TeamMember member, TeamMemberRequest request) {
        member.name = request.name().trim();
        member.designation = request.designation().trim();
        member.photoUrl = request.photoUrl() == null ? "" : request.photoUrl();
        member.bio = request.bio() == null ? "" : request.bio().trim();
        member.displayOrder = request.displayOrder();
        return members.save(member);
    }
}
