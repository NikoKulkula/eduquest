# Database (DB) Folder

This folder contains all the files and scripts necessary to set up, connect to, and manage the database for the application. Below is a description of the files in this directory and their respective roles.

---

## Files and Descriptions

### 1. `courseplan_schema.sql`
This file defines the schema for the database used in the application. It includes the following tables:

- **`classes`**:
  - Represents course classes.
  - Columns:
    - `class_id`: Unique identifier for the class. *(Primary Key)*
    - `start_date`: The start date of the class.
    - `total_ects`: The total ECTS credits offered by the class.
    - `duration`: The duration of the class in weeks.

- **`details`**:
  - Stores additional information about courses.
  - Columns:
    - `course_id`: Unique identifier for the course. *(Primary Key)*
    - `info`: Textual details about the course.

- **`courses`**:
  - Represents the relationship between courses and classes.
  - Columns:
    - `course_id`: Unique identifier for the course.
    - `class_id`: References the `classes` table. *(Foreign Key)*
    - `name`: The name of the course.
    - `periods`: An array of integers indicating the periods in which the course is offered.
    - `ects`: ECTS credits for the course.
    - `href`: A hyperlink to the course page.
  - **Primary Key**: Composite key of `course_id` and `class_id`.

- **`users`**:
  - Contains user information.
  - Columns:
    - `id`: Unique identifier for each user. *(Primary Key)*
    - `email`: The user's email address. *(Unique, Not Null)*
    - `password_hash`: Encrypted password for authentication. *(Not Null)*
    - `name`: Full name of the user. *(Not Null)*
    - `class_id`: References the `classes` table. *(Foreign Key)*
    - `course_link`: Optional link to a related course.
    - `created_at`: Timestamp indicating when the user was created. *(Default: Current Timestamp)*
    - `updated_at`: Timestamp indicating when the user was last updated. *(Auto-updated by a trigger)*
    - `last_login`: Timestamp of the user's last login.
  - Constraints:
    - Validates `email` using a regex pattern.
    - Validates `course_link` if provided.

- **`completed_courses`**:
  - Tracks courses completed by users.
  - Columns:
    - `id`: Unique identifier for each record. *(Primary Key)*
    - `user_id`: References the `users` table. *(Foreign Key)*
    - `course_name`: The name of the completed course. *(Not Null)*
    - `institution`: The institution where the course was completed.
    - `credits`: The number of credits earned.
    - `completion_date`: The date of course completion.
    - `created_at`: Timestamp indicating when the record was created. *(Default: Current Timestamp)*

#### Additional Features:
- **Triggers and Functions**:
  - A PostgreSQL function (`update_updated_at_column`) and trigger (`update_users_updated_at`) are defined to automatically update the `updated_at` field in the `users` table whenever a row is modified.


![DBSchema](./DB_diagram.png)