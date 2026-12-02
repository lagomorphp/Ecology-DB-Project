CREATE DATABASE IF NOT EXISTS ecology;
USE ecology;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS VOTES_ON;
DROP TABLE IF EXISTS TAXA_CONSENSUS;
DROP TABLE IF EXISTS ENV_OBSERVATION;
DROP TABLE IF EXISTS BIO_OBSERVATION;
DROP TABLE IF EXISTS OBSERVATION;
DROP TABLE IF EXISTS TAXA;
DROP TABLE IF EXISTS TAXA_RANK;
DROP TABLE IF EXISTS `USER`; -- backticking to be safe; 'user' is a reserved keyword
SET FOREIGN_KEY_CHECKS = 1;

-- USER Table
CREATE TABLE `USER` (
User_ID INT PRIMARY KEY AUTO_INCREMENT,
Username VARCHAR(50) NOT NULL UNIQUE,
Email VARCHAR(255) NOT NULL UNIQUE,
Password_hash VARCHAR(255) NOT NULL,
`Role` VARCHAR(30) NOT NULL DEFAULT 'Hobbyist'
);

-- TAXA_RANK Table
CREATE TABLE TAXA_RANK (
-- Taxa_ID INT PRIMARY KEY, # Old code
-- Child_rank VARCHAR(30) # Old code
Rank_name VARCHAR(30) PRIMARY KEY, -- 'Domain', 'Kingdom', 'Phylum', 'Class', ....
Rank_order TINYINT NOT NULL UNIQUE -- 1...8
);

-- TAXA Table
CREATE TABLE TAXA (
Taxa_ID INT PRIMARY KEY AUTO_INCREMENT,
Scientific_name VARCHAR(100) NOT NULL,
Common_name VARCHAR(100),
Rank_name VARCHAR(30) NOT NULL, -- new
Parent_taxa_ID INT NULL,   -- null for root taxa
FOREIGN KEY (Parent_Taxa_ID) REFERENCES TAXA(Taxa_ID) ON DELETE RESTRICT, -- new, recursive relation
FOREIGN KEY (Rank_name) REFERENCES TAXA_RANK(Rank_name) -- new
);
-- OBSERVATION Table
CREATE TABLE OBSERVATION (
Observation_ID INT PRIMARY KEY AUTO_INCREMENT,
User_ID INT NULL, -- if a user deletes, just set their observations' uids to null
Category VARCHAR(20) NOT NULL CHECK (Category IN ('Biological', 'Environmental')),
Photo_URL VARCHAR(500),
Latitude DECIMAL(9,6) NOT NULL,
Longitude DECIMAL(9,6) NOT NULL,
Date DATETIME NOT NULL,
FOREIGN KEY (User_ID) REFERENCES `USER`(User_ID) ON DELETE SET NULL # changed default -> null
);
-- BIO_OBSERVATION Table
CREATE TABLE BIO_OBSERVATION (
Observation_ID INT PRIMARY KEY,
Notes TEXT NULL,
FOREIGN KEY (Observation_ID) REFERENCES OBSERVATION(Observation_ID) ON
DELETE CASCADE
);
-- ENV_OBSERVATION Table
CREATE TABLE ENV_OBSERVATION (
Observation_ID INT PRIMARY KEY,
Soil_metrics JSON NULL,
Water_metrics JSON NULL,
Atmospheric_metrics JSON NULL,
Rain_gauge_metrics JSON NULL,
CHECK (Soil_metrics IS NOT NULL OR Water_metrics IS NOT NULL
		OR Atmospheric_metrics IS NOT NULL OR Rain_gauge_metrics IS NOT NULL),
FOREIGN KEY (Observation_ID) REFERENCES OBSERVATION(Observation_ID) ON
DELETE CASCADE
);
-- TAXA_CONSENSUS Table
CREATE TABLE TAXA_CONSENSUS (
Observation_ID INT PRIMARY KEY,
Taxa_ID INT,
Life_stage VARCHAR(30) NULL,
FOREIGN KEY (Taxa_ID) REFERENCES TAXA(Taxa_ID) ON DELETE SET NULL,
FOREIGN KEY (Observation_ID) REFERENCES OBSERVATION(Observation_ID) ON
DELETE CASCADE
);
-- VOTES_ON Table
CREATE TABLE VOTES_ON (
User_ID INT NOT NULL,
Observation_ID INT NOT NULL,
Date DATETIME NOT NULL,
Proposed_Taxa INT NOT NULL, -- Changed from Phase 2, a user may know the taxa but not
Proposed_lifestage VARCHAR(30) NULL, -- the lifestage of the subject of an observation
PRIMARY KEY (User_ID, Observation_ID),
FOREIGN KEY (User_ID) REFERENCES `USER`(User_ID) ON DELETE CASCADE, -- a deleted user's votes go with them
-- Changed: votes reference BIO_OBSERVATION, not TAXA_CONSENSUS. The consensus row is built FROM the
-- votes, so it can't exist before the first vote. If the observation goes, its votes go too.
FOREIGN KEY (Observation_ID) REFERENCES BIO_OBSERVATION(Observation_ID) ON DELETE CASCADE,
FOREIGN KEY (Proposed_Taxa) REFERENCES TAXA(Taxa_ID) ON DELETE CASCADE -- if a taxon is removed, votes for it go too
);