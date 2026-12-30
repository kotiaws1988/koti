# Vijara Real Estate Management
## Client Presentation and User Guide

This guide introduces the Vijara property-management workspace and explains the main user journeys from project setup through booking, payment collection, registration tracking, and reporting.

> **Screenshot note:** The screenshots show the application interface with sample workspace data. No customer personal details are shown; displayed counts and project labels are illustrative.

## 1. Platform overview

The workspace brings project inventory, customer information, bookings, receipts, and registration records into one application. Project floats are tracked individually, and booking and payment activity is reflected in the dashboards and reports.

### Main business flow

1. Create a project and define its float inventory.
2. Add or select a customer.
3. Book an available float and record its sale price.
4. Record receipts against the booking and monitor the pending balance.
5. Record the float’s registration details.
6. Review dashboards and download filtered reports.

## 2. Access and navigation

Users sign in with their assigned account. The screens shown depend on the account role:

- **Administrator:** Operational screens, reports, audit history, and company-title settings.
- **Staff:** Operational screens and reports for the projects available to their account.
- **Customer:** A personal account page showing their booking and receipt information.

### Sign in

1. Open the Vijara application.
2. Enter the username and password provided by the organization.
3. Select **Sign in**.
4. Use the sidebar to open the required workspace screen. Select the user menu’s sign-out control when finished.

Use the sidebar to move between Dashboard, Project, Customer, Booking, Receipt, Registration, Plot Layout, and Reports. Audit is available to administrators.

## 3. Dashboard

The Dashboard provides a quick view of portfolio activity:

- Active projects and total float inventory
- Available floats and active bookings
- Receipts collected, pending balance, and total sale value
- Project sales comparison
- Recent bookings and receipts

![Dashboard with company branding and portfolio overview](presentation-assets/dashboard-client.png){width=85%}

### Company title and style (administrator)

1. Open **Dashboard**.
2. Use **Edit name** to change the centered company title, then select **Save**.
3. Use the style dropdown to choose **Modern**, **Elegant**, **Classic**, or **Minimal**.
4. The selected company name and style are saved centrally and shown to other users.

## 4. Project setup and inventory

The Project screen creates and maintains projects and their floats.

### Create a project

1. Open **Project**.
2. Enter a unique **Project name** and the **Project location**. A location can be typed or selected on the map.
3. Choose a project shape: Rectangle, Square, Irregular, or Custom plotted layout.
4. Enter the total project area and total number of floats.
5. Enter the area in square yards for each float. The allocated total must not exceed the project area.
6. For Irregular or Custom layouts, use the layout editor if a tailored plan is needed. It can define the project boundary, floats, roads, and amenities; an image plan can also be uploaded and aligned.
7. Review the allocated and remaining area, then select **Create project**.

![Project setup form](presentation-assets/project-client.png){width=85%}

The project appears in the Project dashboard. Open **View** to inspect float numbers, areas, and availability. Project names can be edited. Available float areas can be edited. Projects with booking or registration history are protected from deletion.

## 5. Booking a float

Booking reserves an available float for a customer and creates a booking reference.

1. Open **Booking**.
2. Select a **Project**.
3. Select an **Available float**. Its area is displayed for reference.
4. Select an existing customer, or choose **Add** to create one.
   - Customer name is required.
   - Phone and address are optional.
   - Email is optional for a basic customer record; an email is needed for a customer portal login.
5. Enter the agreed **Sale price**.
6. Select **Save booking**.

The system generates a PB number in the format `PB-YYYY-000001` and changes the float from available to booked. The booking appears in the dashboard. Users can view or edit an active booking, or cancel it. A cancellation retains booking and receipt history and makes the float available again.

![Booking form and booking dashboard](presentation-assets/booking-client.png){width=85%}

## 6. Customer search and account summary

The Customer screen is designed for lookup and review.

1. Open **Customer**.
2. Search by customer name, CID, phone, email, or PB number.
3. Select the customer from the customer dropdown.
4. Review the customer’s details and use the project dropdown to show all projects or one project.
5. Review the booking summary, including sale value, collected amount, and pending balance.
6. Select **Download Excel** or **Download PDF** to export the selected customer’s details and related booking and receipt information.

Customers are created from the Booking screen rather than from the Customer search screen.

![Customer search screen](presentation-assets/customer-client.png){width=85%}

## 7. Recording and managing receipts

The Receipt screen records customer payments against active bookings and shows the remaining balance.

### Add a receipt

1. Open **Receipt** and search for the customer by name or CID.
2. Select the customer, then select the booked project and booked float.
3. Review the sale price, amount previously collected, and balance before this receipt.
4. Enter the receipt amount and receipt date.
5. Select the payment mode: Online, Cash, Card, or Others.
   - If **Others** is selected, enter the payment method.
6. Add optional comments.
7. Select **Save receipt**.

The pending balance after the receipt is previewed before saving. A receipt cannot exceed the remaining booking balance. Saved receipts can be viewed, edited, or deleted; edits and deletions update collection and pending totals.

### Search and export receipts

Use the Receipt dashboard criteria to filter by:

- From and To dates
- PB number
- Customer
- Project
- Mode of payment

The table, Excel download, and PDF download use the matching filtered receipts.

![Receipt entry and receipt dashboard filters](presentation-assets/receipt-client.png){width=85%}

## 8. Registration tracking

Registration records track a float’s registration date and document reference.

### Save a registration

1. Open **Registration**.
2. Select a **Project name**.
3. Select the related **Float name**.
4. Enter the **Registration date** and **Registration document number**.
5. Add optional remarks.
6. Select **Save registration**.

Saved registrations appear in Registration records. Use the search criteria to filter by date range, project, float, or document number. Excel and PDF downloads contain the matching records.

![Registration form and registration records](presentation-assets/registration-client.png){width=85%}

## 9. Plot Layout

Plot Layout provides a visual inventory view for a selected project.

1. Open **Plot Layout**.
2. Select a project.
3. Choose **Master Site Plan** or **Compact Site Plan**.
4. Use the legend to distinguish available, booked, and inactive floats.
5. Select a plot to view its float number, area, and status.
6. Use **Refresh** to reload the project’s float data.

When a saved custom layout exists, the screen displays its stored coordinates. Otherwise, the generated arrangement is a conceptual preview and is not a surveyed land map.

![Plot layout and float availability](presentation-assets/plot-layout-client.png){width=85%}

## 10. Reports and downloads

Reports provides a project-level snapshot of inventory and sales activity.

1. Open **Reports**.
2. Choose **All projects** or a specific project.
3. Review the key figures: total, available, booked, and inactive floats; sales; receipts collected; and pending balance.
4. Review the inventory-to-collection flow, float details, bookings, and receipts.
5. Select **Download PDF** or **Download Excel**. The report follows the selected project scope.

![Report filters, summary metrics, and inventory-to-collection flow](presentation-assets/reports-client.png){width=85%}

## 11. Customer portal

Customers with portal accounts can sign in to **My Account** to view their own customer information, booking details, sale price, collected amount, pending balance, and receipt history. The portal is for viewing account information; operational changes are handled by staff.

An email address is required to create a portal login. Whether credentials can be delivered by email depends on the organization’s mail configuration.

## 12. Audit history

Administrators can open **Audit** to review recent system activity, including the time, user, action, affected record type, and event details. This supports operational follow-up and accountability.

![Audit history screen](presentation-assets/audit-client.png){width=85%}

## 13. Suggested client demonstration

For a concise end-to-end presentation:

1. Start on Dashboard and explain the portfolio KPIs and project comparison.
2. Open Project and show how project inventory and float areas are defined.
3. Open Booking and demonstrate selecting a project, available float, customer, and sale price; point out the generated PB number.
4. Open Receipt and show the selected booking’s balance, payment-mode selection, and receipt comments.
5. Open Registration and demonstrate the project/float selection and registration record fields.
6. Finish in Reports and export a project report.
7. If appropriate, show the customer view in My Account and the administrator’s Audit screen.

