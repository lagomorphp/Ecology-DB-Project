USE ecology;
-- Data Loading Script (dummy data)
-- This file contains all INSERT statements with embedded data (NORMALIZED)

-- Insert TAXA_RANK data
INSERT INTO TAXA_RANK (Rank_name, Rank_order) VALUES
-- changed; using 1-8
('Domain', 1),
('Kingdom', 2),
('Phylum', 3),
('Class', 4),
('Order', 5),
('Family', 6),
('Genus', 7),
('Species', 8);

-- Insert USER data
INSERT INTO USER (User_ID, Username, Email, Password_hash, Role) VALUES
(1, 'john_doe', 'john.doe@example.com', 'hashed_password_1', 'Hobbyist'),
(2, 'jane_smith', 'jane.smith@example.com', 'hashed_password_2', 'Bachelor'),
(3, 'dr_wilson', 'wilson@university.edu', 'hashed_password_3', 'PhD'),
(4, 'emily_jones', 'emily.jones@example.com', 'hashed_password_4', 'Master'),
(5, 'admin_user', 'admin@biodiversity.org', 'hashed_password_5', 'Administrator');

-- Insert TAXA data
-- new: added parent_taxa_id
INSERT INTO TAXA (Taxa_ID, Scientific_name, Common_name, Rank_name, Parent_Taxa_ID) VALUES
(1, 'Eukarya', 'Eukaryotes', 'Domain', NULL),
(2, 'Animalia', 'Animals', 'Kingdom', 1),
(3, 'Chordata', 'Chordates', 'Phylum', 2),
(4, 'Aves', 'Birds', 'Class', 3),
(5, 'Passeriformes', 'Perching Birds', 'Order', 4),
(6, 'Corvidae', 'Crows and Jays', 'Family', 5),
(7, 'Corvus', 'Crows', 'Genus', 6),
(8, 'Corvus corax', 'Common Raven', 'Species', 7),
(9, 'Mammalia', 'Mammals', 'Class', 3),
(10, 'Carnivora', 'Carnivores', 'Order', 9),
(11, 'Felidae', 'Cats', 'Family', 10),
(12, 'Felis', 'Small Cats', 'Genus', 11),
(13, 'Felis catus', 'Domestic Cat', 'Species', 12),
(14, 'Plantae', 'Plants', 'Kingdom', 1),
(15, 'Tracheophyta', 'Vascular Plants', 'Phylum', 14),
(16, 'Eudicots', 'True Dicots', 'Class', 15),
(17, 'Rosaceae', 'Rose Family', 'Family', 16),
(18, 'Rosa', 'Roses', 'Genus', 17),
(19, 'Rosa canina', 'Dog Rose', 'Species', 18);

-- Insert OBSERVATION data
INSERT INTO OBSERVATION (Observation_ID, User_ID, Category, Photo_URL, Latitude,
Longitude, Date) VALUES
(1, 1, 'Biological', 'http://example.com/raven.jpg', 40.712776, -74.005974, '2026-09-15
10:30:00'),
(2, 2, 'Biological', 'http://example.com/cat.jpg', 34.052235, -118.243683, '2026-09-16 14:45:00'),
(3, 1, 'Environmental', 'http://example.com/soil.jpg', 47.606209, -122.332069, '2026-09-17
09:15:00'),
(4, 3, 'Biological', 'http://example.com/rose.jpg', 51.507351, -0.127758, '2026-09-18 16:20:00'),
(5, 4, 'Environmental', 'http://example.com/water.jpg', 35.689499, 139.691711, '2026-09-19
11:00:00'),
(6, 2, 'Biological', NULL, 40.714728, -74.006015, '2026-09-20 13:30:00'),
(7, 5, 'Environmental', 'http://example.com/atmosphere.jpg', 48.856613, 2.352222, '2026-09-21
08:45:00');

-- Insert BIO_OBSERVATION data
INSERT INTO BIO_OBSERVATION (Observation_ID, Notes) VALUES
(1, 'Observed a large raven perched on a roof. Displayed intelligent behavior.'),
(2, 'Domestic cat hunting in the garden. Very active during sunset.'),
(4, 'Wild rose plant in full bloom. Beautiful red flowers.'),
(6, 'Bird sighting near Central Park. Appears to be juvenile.');

-- Insert ENV_OBSERVATION data
INSERT INTO ENV_OBSERVATION (Observation_ID, Soil_metrics, Water_metrics,
Atmospheric_metrics, Rain_gauge_metrics) VALUES
(3, '{"pH": 6.8, "salinity": 0.2}', NULL, NULL, NULL),
(5, NULL, '{"pH": 7.2, "color": "clear", "temperature": 15}', NULL, NULL),
(7, NULL, NULL, '{"wind_speed": 12.5, "humidity": 65, "temperature": 22}', '{"intensity": 5.2,
"length": 45}');
-- Insert TAXA_CONSENSUS data
INSERT INTO TAXA_CONSENSUS (Observation_ID, Taxa_ID, Life_stage) VALUES
(1, 8, 'Adult'),
(2, 13, 'Adult'),
(4, 19, 'Flowering'),
(6, 8, 'Juvenile');

-- Insert VOTES_ON data
INSERT INTO VOTES_ON (User_ID, Observation_ID, Date, Proposed_Taxa,
Proposed_lifestage) VALUES
(1, 1, '2026-09-15 10:30:00', 8, 'Adult'),
(2, 1, '2026-09-15 11:00:00', 8, 'Adult'),
(3, 1, '2026-09-15 12:15:00', 7, 'Adult'),
(2, 2, '2026-09-16 14:45:00', 13, 'Adult'),
(4, 2, '2026-09-16 15:30:00', 13, 'Adult'),
(3, 4, '2026-09-18 16:20:00', 19, 'Flowering'),
(1, 4, '2026-09-18 16:45:00', 19, 'Flowering'),
(4, 6, '2026-09-20 13:30:00', 8, 'Juvenile'),
(5, 6, '2026-09-20 14:00:00', 8, 'Adult');