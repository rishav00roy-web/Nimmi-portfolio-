//! Where the cubes are, in the order they were placed.

use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hasher};

pub type Spot = [i32; 3];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cube {
    pub at: Spot,
    /// Position in the palette.
    pub colour: usize,
}

/// A quick hash for keys that are already a single number.
#[derive(Default)]
pub struct Scramble(u64);

impl Hasher for Scramble {
    fn finish(&self) -> u64 {
        self.0
    }
    fn write(&mut self, bytes: &[u8]) {
        for &byte in bytes {
            self.write_u64(self.0 ^ u64::from(byte));
        }
    }
    fn write_u64(&mut self, key: u64) {
        let mixed = key.wrapping_mul(0x9E37_79B9_7F4A_7C15);
        self.0 = mixed ^ (mixed >> 32);
    }
}

pub type SpotMap = HashMap<u64, usize, BuildHasherDefault<Scramble>>;

/// Packs a spot into one number. Good for a million cubes each way.
pub fn key([x, y, z]: Spot) -> u64 {
    let part = |v: i32| (i64::from(v) + (1 << 20)) as u64 & 0x1F_FFFF;
    part(x) << 42 | part(y) << 21 | part(z)
}

#[derive(Default)]
pub struct Grid {
    slots: Vec<Option<Cube>>,
    index: SpotMap,
}

impl Grid {
    /// Later cubes repaint earlier ones; no colour takes the cube away.
    pub fn from_cells(cells: impl Iterator<Item = (Spot, Option<usize>)>) -> Self {
        let mut grid = Self::default();
        for (at, colour) in cells {
            let key = key(at);
            match (colour, grid.index.get(&key)) {
                (Some(colour), Some(&slot)) => grid.slots[slot] = Some(Cube { at, colour }),
                (Some(colour), None) => {
                    grid.index.insert(key, grid.slots.len());
                    grid.slots.push(Some(Cube { at, colour }));
                }
                (None, Some(&slot)) => {
                    grid.slots[slot] = None;
                    grid.index.remove(&key);
                }
                (None, None) => {}
            }
        }
        grid
    }

    pub fn has(&self, at: Spot) -> bool {
        self.index.contains_key(&key(at))
    }

    pub fn cubes(&self) -> impl Iterator<Item = Cube> + '_ {
        self.slots.iter().flatten().copied()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repaints_and_removes() {
        let grid = Grid::from_cells(
            [([0, 0, 0], Some(0)), ([-1, 0, 0], Some(0)), ([0, 0, 0], Some(2)), ([-1, 0, 0], None)].into_iter(),
        );
        assert_eq!(grid.cubes().collect::<Vec<_>>(), [Cube { at: [0, 0, 0], colour: 2 }]);
        assert!(!grid.has([-1, 0, 0]));
    }

    #[test]
    fn keys_do_not_collide_around_zero() {
        let mut seen = std::collections::HashSet::new();
        for x in -3..=3 {
            for y in -3..=3 {
                for z in -3..=3 {
                    assert!(seen.insert(key([x, y, z])));
                }
            }
        }
    }
}
