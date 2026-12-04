-- The planned-runs page and the AI coach were removed from the app.
-- This drops their tables and every row in them. Not reversible.

-- DropTable
DROP TABLE "PlannedWorkout";

-- DropTable
DROP TABLE "ChatMessage";
