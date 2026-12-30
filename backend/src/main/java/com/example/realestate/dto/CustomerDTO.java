package com.example.realestate.dto;


public class CustomerDTO {
    private String cid;
    private String name;
    private String phone;
	public CustomerDTO() {
		super();
		// TODO Auto-generated constructor stub
	}
	public String getCid() {
		return cid;
	}
	public void setCid(String cid) {
		this.cid = cid;
	}
	public String getName() {
		return name;
	}
	public void setName(String name) {
		this.name = name;
	}
	public String getPhone() {
		return phone;
	}
	public void setPhone(String phone) {
		this.phone = phone;
	}
	@Override
	public String toString() {
		return "CustomerDTO [cid=" + cid + ", name=" + name + ", phone=" + phone + "]";
	}

    // Getters and setters
    
}