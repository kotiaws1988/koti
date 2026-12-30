
package com.example.realestate.dao;

import com.example.realestate.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    @Query("""
        SELECT CASE WHEN COUNT(p) > 0 THEN true ELSE false END
        FROM Project p
        WHERE LOWER(TRIM(p.name)) = LOWER(TRIM(:name))
    """)
    boolean existsByNormalizedName(@Param("name") String name);

    @Query("""
        SELECT CASE WHEN COUNT(p) > 0 THEN true ELSE false END
        FROM Project p
        WHERE LOWER(TRIM(p.name)) = LOWER(TRIM(:name))
          AND p.id <> :id
    """)
    boolean existsByNormalizedNameAndIdNot(
        @Param("name") String name,
        @Param("id") Long id
    );
}
