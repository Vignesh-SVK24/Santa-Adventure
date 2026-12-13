-- ============================================================================
-- Migration 003: Seed Festive Achievements
-- ============================================================================

INSERT INTO public.achievements (id, name, description, icon, criteria, reward_details)
VALUES
    ('first_run', 'First Sleigh Ride', 'Complete your very first run in Santa Adventure.', '🛷', '{"type":"total_games","target":1}', '{"badge":"Sleigh Rookie"}'),
    ('candy_collector_50', 'Sugar Rush', 'Collect 50 candies across all runs.', '🍬', '{"type":"total_candies","target":50}', '{"badge":"Candy Crafter"}'),
    ('gift_giver_10', 'Holiday Spirit', 'Deliver 10 gifts to children in Gift Zones.', '🎁', '{"type":"total_gifts","target":10}', '{"badge":"Gift Bearer"}'),
    ('score_5000', 'Winter Legend', 'Reach a single-run score of 5,000 or more.', '⭐', '{"type":"best_score","target":5000}', '{"badge":"North Star"}'),
    ('marathon_1000m', 'Arctic Sprinter', 'Travel 1,000 meters in a single run.', '❄️', '{"type":"single_distance","target":1000}', '{"badge":"Blizzard Runner"}')
ON CONFLICT (id) DO NOTHING;
