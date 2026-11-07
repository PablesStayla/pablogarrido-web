// PostgreSQL has no disposable local SQLite file to reset.
// Never implement an unaudited DROP DATABASE from this command.
console.error("db:reset está deshabilitado para PostgreSQL por seguridad.");
console.error("Usa una BD local pegm_e2e desechable y pnpm test:e2e.");
process.exitCode = 1;
