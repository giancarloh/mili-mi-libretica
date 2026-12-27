import type { Categoria, TipoMovimiento } from '../domain/models';
import type { MiliDB } from '../infrastructure/db';
import { generateId } from './ids';

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export async function listCategorias(db: MiliDB): Promise<Categoria[]> {
  const rows = await db.categorias.toArray();
  return rows.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es-VE'));
}

export async function createCategoria(
  db: MiliDB,
  input: { nombre: string; tipo: TipoMovimiento },
): Promise<Categoria> {
  const clean = normalizeName(input.nombre);
  if (!clean) throw new Error('El nombre de la categoría es obligatorio.');
  if (clean.length > 50)
    throw new Error('El nombre de la categoría no debe pasar de 50 caracteres.');

  const all = await db.categorias.toArray();
  const duplicate = all.some(
    (c) => c.tipo === input.tipo && c.nombre.toLowerCase() === clean.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(`Ya existe la categoría "${clean}".`);
  }
  const maxOrder = all
    .filter((c) => c.tipo === input.tipo)
    .reduce((m, c) => Math.max(m, c.orden), 0);
  const cat: Categoria = {
    id: generateId(),
    nombre: clean,
    tipo: input.tipo,
    es_sistema: false,
    archivada: false,
    orden: maxOrder + 1,
  };
  await db.categorias.add(cat);
  return cat;
}

export async function renameCategoria(db: MiliDB, id: string, nombre: string): Promise<Categoria> {
  const clean = normalizeName(nombre);
  if (!clean) throw new Error('El nombre de la categoría es obligatorio.');
  if (clean.length > 50)
    throw new Error('El nombre de la categoría no debe pasar de 50 caracteres.');

  const current = await db.categorias.get(id);
  if (!current) throw new Error('Categoría no encontrada.');

  const all = await db.categorias.toArray();
  const duplicate = all.some(
    (c) => c.id !== id && c.tipo === current.tipo && c.nombre.toLowerCase() === clean.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(`Ya existe otra categoría llamada "${clean}".`);
  }
  const updated: Categoria = { ...current, nombre: clean };
  await db.categorias.put(updated);
  return updated;
}

export async function toggleArchivarCategoria(
  db: MiliDB,
  id: string,
  archivada: boolean,
): Promise<Categoria> {
  const current = await db.categorias.get(id);
  if (!current) throw new Error('Categoría no encontrada.');
  const updated: Categoria = { ...current, archivada };
  await db.categorias.put(updated);
  return updated;
}
