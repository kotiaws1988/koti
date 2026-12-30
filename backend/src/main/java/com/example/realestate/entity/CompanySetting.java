package com.example.realestate.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "company_settings")
public class CompanySetting {
    @Id
    @Column(name = "setting_key", length = 100)
    public String key;

    @Column(name = "setting_value", nullable = false, length = 1000)
    public String value;

    public CompanySetting() {}

    public CompanySetting(String key, String value) {
        this.key = key;
        this.value = value;
    }
}
