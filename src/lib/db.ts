import fs from "node:fs";
import path from "node:path";

interface StatementSync {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface DatabaseSyncInstance {
  exec(sql: string): void;
  prepare(sql: string): StatementSync;
  close(): void;
}

interface SqliteModule {
  DatabaseSync: new (filename: string) => DatabaseSyncInstance;
}

const globalForDb = globalThis as unknown as {
  __mercadoSolidarioDb?: DatabaseSyncInstance;
  __mercadoSolidarioSchemaV4?: boolean;
};

function loadSqliteModule(): SqliteModule {
  const getBuiltin = (process as unknown as { getBuiltinModule?: (name: string) => SqliteModule })
    .getBuiltinModule;
  if (typeof getBuiltin === "function") {
    return getBuiltin("node:sqlite");
  }
  // eslint-disable-next-line no-eval
  return eval("require")("node:sqlite") as SqliteModule;
}

export function getDb(): DatabaseSyncInstance {
  if (!globalForDb.__mercadoSolidarioDb) {
    const dataDir = process.env.DATA_DIR || path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const dbPath = path.join(dataDir, "mercado-solidario.db");
    const { DatabaseSync } = loadSqliteModule();
    const db = new DatabaseSync(dbPath);

    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");

    globalForDb.__mercadoSolidarioDb = db;
  }

  if (!globalForDb.__mercadoSolidarioSchemaV4) {
    initSchema(globalForDb.__mercadoSolidarioDb);
    globalForDb.__mercadoSolidarioSchemaV4 = true;
  }

  return globalForDb.__mercadoSolidarioDb;
}

function hasColumn(db: DatabaseSyncInstance, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => String(c.name) === column);
}

function initSchema(db: DatabaseSyncInstance) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS volunteers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unit TEXT NOT NULL DEFAULT 'kg',
      default_pack REAL NOT NULL DEFAULT 1,
      basket_qty REAL NOT NULL DEFAULT 1,
      stock_qty REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS families (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      responsible_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      members_count INTEGER NOT NULL DEFAULT 1,
      priority TEXT NOT NULL DEFAULT 'normal',
      notes TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_date TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'Entrada',
      notes TEXT DEFAULT '',
      volunteer_id INTEGER,
      volunteer_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS entry_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      packs_count REAL NOT NULL DEFAULT 1,
      pack_label TEXT NOT NULL DEFAULT '',
      qty REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_date TEXT NOT NULL,
      family_id INTEGER REFERENCES families(id) ON DELETE SET NULL,
      family_name TEXT NOT NULL,
      basket_name TEXT NOT NULL DEFAULT 'Cesta Básica',
      baskets_count INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      volunteer_id INTEGER,
      volunteer_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donation_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      qty REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS basket_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS basket_template_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_id INTEGER NOT NULL REFERENCES basket_templates(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      qty REAL NOT NULL
    );
  `);

  // Safe migrations for existing databases
  if (!hasColumn(db, "products", "default_pack")) {
    db.exec("ALTER TABLE products ADD COLUMN default_pack REAL NOT NULL DEFAULT 1;");
  }
  if (!hasColumn(db, "products", "active")) {
    db.exec("ALTER TABLE products ADD COLUMN active INTEGER NOT NULL DEFAULT 1;");
  }
  if (!hasColumn(db, "entry_items", "packs_count")) {
    db.exec("ALTER TABLE entry_items ADD COLUMN packs_count REAL NOT NULL DEFAULT 1;");
  }
  if (!hasColumn(db, "entry_items", "pack_label")) {
    db.exec("ALTER TABLE entry_items ADD COLUMN pack_label TEXT NOT NULL DEFAULT '';");
  }
  if (!hasColumn(db, "donations", "basket_name")) {
    db.exec("ALTER TABLE donations ADD COLUMN basket_name TEXT NOT NULL DEFAULT 'Cesta Básica';");
  }

  // Seed initial volunteer Daniel
  const existingVolunteer = db
    .prepare("SELECT COUNT(*) as total FROM volunteers")
    .get() as { total: number };

  if (!existingVolunteer || Number(existingVolunteer.total) === 0) {
    db.prepare("INSERT INTO volunteers (name, phone) VALUES (?, ?)").run(
      "Daniel",
      "48998003796"
    );
  }

  // Clean food catalog: [name, unit, default_pack, basket_qty]
  const defaultItems: Array<[string, string, number, number]> = [
    ["Arroz", "kg", 1, 5],
    ["Feijão", "kg", 1, 2],
    ["Açúcar", "kg", 1, 1],
    ["Óleo de Soja", "L", 0.9, 0.9],
    ["Macarrão", "kg", 0.5, 1],
    ["Café", "kg", 0.5, 0.5],
    ["Farinha de Trigo", "kg", 1, 1],
    ["Fubá", "kg", 0.5, 0.5],
    ["Sal", "kg", 1, 1],
    ["Molho de Tomate", "un", 1, 2],
    ["Leite", "L", 1, 2],
    ["Biscoito", "un", 1, 1],
  ];

  const existingProducts = db
    .prepare("SELECT COUNT(*) as total FROM products")
    .get() as { total: number };

  // Also migrate legacy seeded names if no entries/donations were made yet
  const legacyItem = db
    .prepare("SELECT id FROM products WHERE name LIKE '%(pacote%' LIMIT 1")
    .get();
  const entriesCnt = db
    .prepare("SELECT COUNT(*) as c FROM entries")
    .get() as { c: number };

  if (
    !existingProducts ||
    Number(existingProducts.total) === 0 ||
    (legacyItem && Number(entriesCnt.c) === 0)
  ) {
    if (legacyItem && Number(entriesCnt.c) === 0) {
      db.exec("DELETE FROM products;");
    }
    const insertStmt = db.prepare(
      "INSERT INTO products (name, unit, default_pack, basket_qty, stock_qty) VALUES (?, ?, ?, ?, 0)"
    );
    for (const [name, unit, defaultPack, basketQty] of defaultItems) {
      insertStmt.run(name, unit, defaultPack, basketQty);
    }
  }

  // Seed default basket templates (Pequena, Média, Grande) if none exist
  const existingTemplates = db
    .prepare("SELECT COUNT(*) as total FROM basket_templates")
    .get() as { total: number };

  if (!existingTemplates || Number(existingTemplates.total) === 0) {
    const productRows = db
      .prepare("SELECT id, name FROM products WHERE active = 1")
      .all();
    const byName = new Map<string, number>();
    for (const r of productRows) {
      byName.set(String(r.name), Number(r.id));
    }

    const templatesSeed: Array<{
      name: string;
      description: string;
      sortOrder: number;
      items: Array<[string, number]>;
    }> = [
      {
        name: "Cesta Pequena",
        description: "Para 1 a 2 pessoas",
        sortOrder: 1,
        items: [
          ["Arroz", 2],
          ["Feijão", 1],
          ["Açúcar", 1],
          ["Óleo de Soja", 0.9],
          ["Macarrão", 0.5],
          ["Café", 0.5],
          ["Sal", 1],
          ["Molho de Tomate", 1],
          ["Leite", 1],
          ["Biscoito", 1],
        ],
      },
      {
        name: "Cesta Média",
        description: "Para 3 a 4 pessoas",
        sortOrder: 2,
        items: [
          ["Arroz", 5],
          ["Feijão", 2],
          ["Açúcar", 1],
          ["Óleo de Soja", 0.9],
          ["Macarrão", 1],
          ["Café", 0.5],
          ["Farinha de Trigo", 1],
          ["Fubá", 0.5],
          ["Sal", 1],
          ["Molho de Tomate", 2],
          ["Leite", 2],
          ["Biscoito", 1],
        ],
      },
      {
        name: "Cesta Grande",
        description: "Para 5 ou mais pessoas",
        sortOrder: 3,
        items: [
          ["Arroz", 10],
          ["Feijão", 4],
          ["Açúcar", 2],
          ["Óleo de Soja", 1.8],
          ["Macarrão", 2],
          ["Café", 1],
          ["Farinha de Trigo", 2],
          ["Fubá", 1],
          ["Sal", 1],
          ["Molho de Tomate", 3],
          ["Leite", 4],
          ["Biscoito", 2],
        ],
      },
    ];

    const insertTpl = db.prepare(
      "INSERT INTO basket_templates (name, description, sort_order) VALUES (?, ?, ?)"
    );
    const insertTplItem = db.prepare(
      "INSERT INTO basket_template_items (template_id, product_id, qty) VALUES (?, ?, ?)"
    );

    for (const tpl of templatesSeed) {
      const res = insertTpl.run(tpl.name, tpl.description, tpl.sortOrder);
      const tplId = Number(res.lastInsertRowid);
      for (const [prodName, qty] of tpl.items) {
        const prodId = byName.get(prodName);
        if (prodId) {
          insertTplItem.run(tplId, prodId, qty);
        }
      }
    }
  }
}

export function withTransaction<T>(db: DatabaseSyncInstance, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
