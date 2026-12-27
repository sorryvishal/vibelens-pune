-- Local District snapshot. Sources and menu evidence in frontend/src/venues.ts.
-- Refresh only unchanged previous seed values. Never seed reports.
BEGIN;
LOCK TABLE venues IN SHARE ROW EXCLUSIVE MODE;
WITH listing(name, category, area, address, for_two, source, maps_url) AS (VALUES
  ('Cafe Goodluck', 'cafe', 'Deccan', '759/75, Goodluck Chowk, Deccan Gymkhana, Pune', 500,
   'https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana',
   'https://www.google.com/maps/dir/?api=1&destination=Cafe%20Goodluck%2C%20759%2F75%2C%20Goodluck%20Chowk%2C%20Deccan%20Gymkhana%2C%20Pune'),
  ('Vaishali', 'food', 'FC Road', '1218/1, Rage Path, Ganeshwadi, Shivajinagar, Pune', 600,
   'https://www.district.in/dining/pune/vaishali-fc-road',
   'https://www.google.com/maps/dir/?api=1&destination=Vaishali%2C%201218%2F1%2C%20Rage%20Path%2C%20Ganeshwadi%2C%20Shivajinagar%2C%20Pune'),
  ('Roopali Restaurant', 'food', 'FC Road', '1227, opposite British Library, FC Road, Pune', 400,
   'https://www.district.in/dining/pune/roopali-restaurant-fc-road',
   'https://www.google.com/maps/dir/?api=1&destination=Roopali%20Restaurant%2C%201227%2C%20opposite%20British%20Library%2C%20FC%20Road%2C%20Pune'),
  ('Wadeshwar', 'food', 'FC Road', 'Survey 1229/A, Ghole Road, near FC Road, Pune', 500,
   'https://www.district.in/dining/pune/wadeshwar-fc-road',
   'https://www.google.com/maps/dir/?api=1&destination=Wadeshwar%2C%20Survey%201229%2FA%2C%20Ghole%20Road%2C%20near%20FC%20Road%2C%20Pune'),
  ('Cafe Kathaa', 'cafe', 'FC Road', 'British Library Old Building, Ganeshwadi, Pune', 1500,
   'https://www.district.in/dining/pune/cafe-kathaa-fc-road',
   'https://www.google.com/maps/dir/?api=1&destination=Cafe%20Kathaa%2C%20British%20Library%20Old%20Building%2C%20Ganeshwadi%2C%20Pune'),
  ('Cafe Peter', 'cafe', 'Dhole Patil Road', 'Shops 1 & 2, City Bay, Dhole Patil Road, Pune', 1100,
   'https://www.district.in/dining/pune/cafe-peter-dhole-patil-road',
   'https://www.google.com/maps/dir/?api=1&destination=Cafe%20Peter%2C%20Shops%201%20%26%202%2C%20City%20Bay%2C%20Dhole%20Patil%20Road%2C%20Pune'),
  ('Shrooms Cafe', 'cafe', 'Deccan', '98/1, Ketkar Path, Deccan Gymkhana, Pune', 300,
   'https://www.district.in/dining/pune/shrooms-cafe-deccan-gymkhana',
   'https://www.google.com/maps/dir/?api=1&destination=Shrooms%20Cafe%2C%2098%2F1%2C%20Ketkar%20Path%2C%20Deccan%20Gymkhana%2C%20Pune'),
  ('Cafe Durga', 'cafe', 'Kothrud', 'Shop 16, Kumar Parisar, near Mahesh Vidyalaya, Pune', 400,
   'https://www.district.in/dining/pune/cafe-durga-10-kothrud',
   'https://www.google.com/maps/dir/?api=1&destination=Cafe%20Durga%2C%20Shop%2016%2C%20Kumar%20Parisar%2C%20near%20Mahesh%20Vidyalaya%2C%20Pune'),
  ('Theobroma', 'food', 'Kothrud', 'Shop 16, Fountain Head Apartment, Karishma Society, Pune', 500,
   'https://www.district.in/dining/pune/theobroma-kothrud',
   'https://www.google.com/maps/dir/?api=1&destination=Theobroma%2C%20Shop%2016%2C%20Fountain%20Head%20Apartment%2C%20Karishma%20Society%2C%20Pune'),
  ('Third Wave Coffee', 'cafe', 'FC Road', '566-C/A, opposite Fergusson College, FC Road, Pune', 800,
   'https://www.district.in/dining/pune/third-wave-coffee-fc-road',
   'https://www.google.com/maps/dir/?api=1&destination=Third%20Wave%20Coffee%2C%20566-C%2FA%2C%20opposite%20Fergusson%20College%2C%20FC%20Road%2C%20Pune'),
  ('Cafe Black Cat & Wolf', 'cafe', 'Deccan', 'Pradip Chambers, Law College Road, Deccan Gymkhana, Pune', 1600,
   'https://www.district.in/dining/pune/cafe-black-cat-wolf-deccan-gymkhana',
   'https://www.google.com/maps/dir/?api=1&destination=Cafe%20Black%20Cat%20%26%20Wolf%2C%20Pradip%20Chambers%2C%20Law%20College%20Road%2C%20Deccan%20Gymkhana%2C%20Pune'),
  ('TRYST Café & Diner', 'cafe', 'FC Road', '1184/4, Shops 8 & 9, Gokul Nagar, FC Road, Pune', 1600,
   'https://www.district.in/dining/pune/tryst-caf%C3%A9-diner-shivaji-nagar',
   'https://www.google.com/maps/dir/?api=1&destination=TRYST%20Caf%C3%A9%20%26%20Diner%2C%201184%2F4%2C%20Shops%208%20%26%209%2C%20Gokul%20Nagar%2C%20FC%20Road%2C%20Pune')
)
INSERT INTO venues (name, category, area, address, avg_spend_inr, source, maps_url, last_checked_at)
SELECT name, category, area, address, for_two / 2, source, maps_url, TIMESTAMPTZ '2026-12-26 20:20:00+05:30'
FROM listing l
WHERE NOT EXISTS (SELECT 1 FROM venues v WHERE v.source = l.source);
WITH prices(source,previous,current_price) AS (VALUES
('https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana',250,250),
('https://www.district.in/dining/pune/vaishali-fc-road',300,300),
('https://www.district.in/dining/pune/roopali-restaurant-fc-road',200,200),
('https://www.district.in/dining/pune/wadeshwar-fc-road',250,250),
('https://www.district.in/dining/pune/cafe-kathaa-fc-road',750,750),
('https://www.district.in/dining/pune/cafe-peter-dhole-patil-road',550,550),
('https://www.district.in/dining/pune/shrooms-cafe-deccan-gymkhana',150,150),
('https://www.district.in/dining/pune/cafe-durga-10-kothrud',200,200),
('https://www.district.in/dining/pune/theobroma-kothrud',250,250),
('https://www.district.in/dining/pune/third-wave-coffee-fc-road',400,400),
('https://www.district.in/dining/pune/cafe-black-cat-wolf-deccan-gymkhana',800,800),
('https://www.district.in/dining/pune/tryst-caf%C3%A9-diner-shivaji-nagar',500,800)
) UPDATE venues v SET avg_spend_inr=p.current_price,last_checked_at='2026-12-26 20:20+05:30'
FROM prices p WHERE v.source=p.source AND v.avg_spend_inr=p.previous
AND v.last_checked_at='2026-12-20 15:40:09+05:30';

WITH hours(source,weekly,previous) AS (VALUES
('https://www.district.in/dining/pune/cafe-goodluck-deccan-gymkhana','[[["08:00","23:15"]],[["08:00","23:15"]],[["08:00","23:15"]],[["08:00","23:15"]],[["08:00","23:15"]],[["08:00","23:15"]],[["08:00","23:15"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/vaishali-fc-road','[[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/roopali-restaurant-fc-road','[[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/wadeshwar-fc-road','[[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/cafe-kathaa-fc-road','[[["08:00","22:30"]],[["08:00","22:30"]],[["08:00","22:30"]],[["08:00","22:30"]],[["08:00","22:30"]],[["08:00","22:30"]],[["08:00","22:30"]]]'::jsonb,'[[["10:15","22:15"]],[["10:15","22:15"]],[["10:15","22:15"]],[["10:15","22:15"]],[["12:15","22:00"]],[["10:15","22:15"]],[["10:15","22:15"]]]'::jsonb),
('https://www.district.in/dining/pune/cafe-peter-dhole-patil-road','[[["08:00","23:30"]],[["08:00","23:30"]],[["08:00","23:30"]],[["08:00","23:30"]],[["08:00","23:30"]],[["08:00","23:30"]],[["08:00","23:30"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/shrooms-cafe-deccan-gymkhana','[[["10:00","23:30"]],[["10:00","23:30"]],[["10:00","23:30"]],[["10:00","23:30"]],[["10:00","23:30"]],[["10:00","23:30"]],[["10:00","23:30"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/cafe-durga-10-kothrud','[[["11:30","22:30"]],[["11:30","22:30"]],[["11:30","22:30"]],[["11:30","22:30"]],[["11:30","22:30"]],[["11:30","22:30"]],[["11:30","22:30"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/theobroma-kothrud','[[["09:00","23:00"]],[["09:00","23:00"]],[["09:00","23:00"]],[["09:00","23:00"]],[["09:00","23:00"]],[["09:00","23:00"]],[["09:00","23:00"]]]'::jsonb,'[[["08:00","23:59"]],[["08:00","23:59"]],[["08:00","23:59"]],[["08:00","23:59"]],[["08:00","23:59"]],[["08:00","23:59"]],[["08:00","23:59"]]]'::jsonb),
('https://www.district.in/dining/pune/third-wave-coffee-fc-road','[[["08:00","03:00"]],[["08:00","03:00"]],[["08:00","03:00"]],[["08:00","03:00"]],[["08:00","03:00"]],[["08:00","03:00"]],[["08:00","03:00"]]]'::jsonb,'[[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]],[["08:00","23:59"],["00:00","03:00"]]]'::jsonb),
('https://www.district.in/dining/pune/cafe-black-cat-wolf-deccan-gymkhana','[[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]],[["07:00","23:00"]]]'::jsonb,NULL),
('https://www.district.in/dining/pune/tryst-caf%C3%A9-diner-shivaji-nagar','[[["10:30","23:00"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","23:00"]],[["10:30","23:00"]]]'::jsonb,'[[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]],[["10:30","22:30"]]]'::jsonb)
) UPDATE venues v SET weekly_hours=h.weekly, hours_checked_at='2026-12-26 20:20+05:30'
FROM hours h WHERE v.source=h.source AND (
 (v.hours_checked_at IS NULL AND v.weekly_hours IS NULL) OR
 (v.hours_checked_at='2026-12-21 15:30+05:30' AND v.weekly_hours=COALESCE(h.previous,h.weekly))
);

WITH cinemas(name,area,address,source) AS (VALUES
('City Pride Kothrud','Kothrud','Survey 20/1,2, near Tara Residency, Kothrud, Pune','https://in.bookmyshow.com/cinemas/pune/city-pride-kothrud/buytickets/CPKT'),
('City Pride R Deccan','Deccan','2nd Floor, R Deccan Mall, Jangli Maharaj Road, Pune','https://in.bookmyshow.com/cinemas/pune/city-pride-r-deccan/buytickets/CTRD'),
('PVR ICON The Pavillion','Shivajinagar','3rd Floor, Pavillion Mall, Senapati Bapat Road, Pune','https://in.bookmyshow.com/cinemas/pune/pvr-icon-the-pavillion-pune/buytickets/PIPO')
) INSERT INTO venues(name,area,category,address,source,last_checked_at)
SELECT name,area,'movie',address,source,'2026-12-21 15:30+05:30' FROM cinemas c
WHERE NOT EXISTS (SELECT 1 FROM venues v WHERE v.source=c.source);
COMMIT;
