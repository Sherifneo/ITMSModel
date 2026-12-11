-- 036_task_number_sequence.sql
CREATE TABLE IF NOT EXISTS task_number_sequences (
    sequence_year INT PRIMARY KEY,
    last_number   INT NOT NULL DEFAULT 0,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                  ON UPDATE CURRENT_TIMESTAMP
);
