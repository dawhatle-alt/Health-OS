'use client';

import type React from 'react';
import {
  Card,
  CardContent,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';

export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
};

type DataTableProps<T> = {
  title: string;
  rows: T[];
  columns: Column<T>[];
  emptyText?: string;
};

export function StatusChip({ label }: { label: string }) {
  const color =
    label.toLowerCase().includes('high') || label.toLowerCase().includes('failed')
      ? 'error'
      : label.toLowerCase().includes('watch') || label.toLowerCase().includes('review')
        ? 'warning'
        : label.toLowerCase().includes('low')
          ? 'warning'
          : 'success';

  return <Chip label={label} color={color} variant="outlined" size="small" />;
}

export function DataTable<T extends Record<string, unknown>>({
  title,
  rows,
  columns,
  emptyText = 'No records yet.'
}: DataTableProps<T>) {
  return (
    <Card>
      <CardContent sx={{ overflowX: 'auto' }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          {title}
        </Typography>
        {rows.length === 0 ? (
          <Typography color="text.secondary">{emptyText}</Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell key={String(column.key)} sx={{ fontWeight: 800 }}>
                    {column.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={String(row.id ?? index)} hover>
                  {columns.map((column) => (
                    <TableCell key={String(column.key)}>
                      {column.render ? column.render(row) : String(row[column.key] ?? '')}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
