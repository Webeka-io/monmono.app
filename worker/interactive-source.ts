// Use the same reviewed edition, component links and expiry checks as the learner.
import { oral, programme, examen } from "../lib/v2/catalogue";
process.stdout.write(
  JSON.stringify({ oral: oral(), programme: programme(), examen: examen() }),
);
