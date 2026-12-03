#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/80767be9ea8498343a752fc7e2c13c7a7e65e571bd729566e080c852ea630d70/contract';
import startContract from '../../snapshots/80767be9ea8498343a752fc7e2c13c7a7e65e571bd729566e080c852ea630d70/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/97065a5c2837ad7f4086058de17847c0c10b6fbc6ab17c0bc861f7df18bd8171/contract';
import endContract from '../../snapshots/97065a5c2837ad7f4086058de17847c0c10b6fbc6ab17c0bc861f7df18bd8171/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Preference',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('employeeId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sugar', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('teaOrBlackCoffee', 'text', {
            notNull: true,
            default: lit('tea'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Preference',
        constraint: 'Preference_employeeId_key',
        columns: ['employeeId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Preference',
        foreignKey: {
          name: 'Preference_employeeId_fkey',
          columns: ['employeeId'],
          references: { schema: 'public', table: 'Employee', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
