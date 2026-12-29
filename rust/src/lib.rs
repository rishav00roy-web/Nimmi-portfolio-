//! Cubes in, one mesh out. JavaScript describes a shape as coloured cubes; this crate builds its corners,
//! normals, colours and triangles.
//!
//! `mesh` holds the geometry and knows nothing about the browser. This file is the thin layer JavaScript calls.

mod grid;
mod mesh;

pub use grid::{Cube, Grid};
pub use mesh::{plain, smooth, Mesh};

use std::cell::RefCell;

/// Numbers per cube in the input: x, y, z and the position of its colour in the palette.
const CELL: usize = 4;

#[derive(Default)]
struct Workbench {
    cells: Vec<i32>,
    palette: Vec<[f64; 3]>,
    mesh: Mesh,
}

thread_local! {
    static BENCH: RefCell<Workbench> = RefCell::default();
}

fn with<R>(work: impl FnOnce(&mut Workbench) -> R) -> R {
    BENCH.with(|bench| work(&mut bench.borrow_mut()))
}

/// Makes room for `count` cubes and says where to write them. A colour of -1 removes the cube at that spot.
#[no_mangle]
pub extern "C" fn cells(count: usize) -> *mut i32 {
    with(|bench| {
        bench.cells.clear();
        bench.cells.resize(count * CELL, 0);
        bench.cells.as_mut_ptr()
    })
}

/// Makes room for `count` colours (linear red, green, blue) and says where to write them.
#[no_mangle]
pub extern "C" fn palette(count: usize) -> *mut f64 {
    with(|bench| {
        bench.palette.clear();
        bench.palette.resize(count, [0.0; 3]);
        bench.palette.as_mut_ptr().cast()
    })
}

/// Builds the mesh and returns how many four-cornered faces it has. `soft` is how often corners are relaxed;
/// 0 keeps hard cubes.
#[no_mangle]
pub extern "C" fn sculpt(size: f64, soft: u32) -> usize {
    with(|bench| {
        let grid = Grid::from_cells(bench.cells.chunks_exact(CELL).map(|cell| {
            let colour = usize::try_from(cell[3]).ok();
            ([cell[0], cell[1], cell[2]], colour)
        }));
        bench.mesh = match soft {
            0 => plain(&grid, &bench.palette, size),
            _ => smooth(&grid, &bench.palette, size, soft),
        };
        bench.mesh.faces()
    })
}

#[no_mangle]
pub extern "C" fn positions() -> *const f32 {
    with(|bench| bench.mesh.positions.as_ptr().cast())
}

#[no_mangle]
pub extern "C" fn normals() -> *const f32 {
    with(|bench| bench.mesh.normals.as_ptr().cast())
}

#[no_mangle]
pub extern "C" fn colours() -> *const f32 {
    with(|bench| bench.mesh.colours.as_ptr().cast())
}

#[no_mangle]
pub extern "C" fn triangles() -> *const u32 {
    with(|bench| bench.mesh.triangles.as_ptr())
}
