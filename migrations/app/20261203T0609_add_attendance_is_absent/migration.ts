#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/97065a5c2837ad7f4086058de17847c0c10b6fbc6ab17c0bc861f7df18bd8171/contract';
import startContract from '../../snapshots/97065a5c2837ad7f4086058de17847c0c10b6fbc6ab17c0bc861f7df18bd8171/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e68f1f9691ae7807ce94df43df1ddfbbb1209f7e33be5ad3891315ad666f3ef6/contract';
import endContract from '../../snapshots/e68f1f9691ae7807ce94df43df1ddfbbb1209f7e33be5ad3891315ad666f3ef6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropDefault({ schema: 'public', table: 'Preference', column: 'sugar' }),
      this.dropDefault({ schema: 'public', table: 'Preference', column: 'teaOrBlackCoffee' }),
      this.addColumn({
        schema: 'public',
        table: 'Attendance',
        column: col('isAbsent', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
