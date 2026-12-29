//! Two ways to turn cubes into a mesh: `smooth` for soft vinyl-toy shapes, `plain` for hard cubes.

use crate::grid::{key, Grid, Spot, SpotMap};

type Vec3 = [f64; 3];

/// The six sides of a cube: which way each faces, and the two directions along it.
const FACES: [[Spot; 3]; 6] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];
/// Smooth faces are cut in four; these are the starting corners of each piece.
const QUARTERS: [[i32; 2]; 4] = [[-1, -1], [0, -1], [0, 0], [-1, 0]];
const CORNERS: [[i32; 2]; 4] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/// Two shades count as one material when they are this close. Those blend; others keep a crisp line.
const ALIKE: f64 = 0.13;

/// Four corners per face, two triangles each.
#[derive(Default)]
pub struct Mesh {
    pub positions: Vec<[f32; 3]>,
    pub normals: Vec<[f32; 3]>,
    pub colours: Vec<[f32; 3]>,
    pub triangles: Vec<u32>,
}

impl Mesh {
    pub fn faces(&self) -> usize {
        self.positions.len() / 4
    }

    fn corner(&mut self, position: Vec3, normal: Vec3, colour: Vec3) {
        self.positions.push(position.map(|v| v as f32));
        self.normals.push(normal.map(|v| v as f32));
        self.colours.push(colour.map(|v| v as f32));
    }

    /// Joins the last four corners, split along the given order.
    fn close_face(&mut self, order: [u32; 6]) {
        let first = self.positions.len() as u32 - 4;
        self.triangles.extend(order.map(|i| first + i));
    }
}

/// `p + n + u * s + v * t`, one axis at a time.
fn along(p: Spot, [n, u, v]: &[Spot; 3], s: i32, t: i32) -> Spot {
    std::array::from_fn(|a| p[a] + n[a] + u[a] * s + v[a] * t)
}

/// A corner shared by several faces. On a grid it never has more than six neighbours.
#[derive(Default)]
struct Joint {
    near: [u32; 6],
    count: usize,
    /// Palette positions of the faces that meet here.
    shades: Vec<usize>,
}

impl Joint {
    fn link(&mut self, other: u32) {
        if !self.near[..self.count].contains(&other) {
            self.near[self.count] = other;
            self.count += 1;
        }
    }
    fn near(&self) -> &[u32] {
        &self.near[..self.count]
    }
}

/// Every face is cut in four, then the corners are relaxed `soft` times: 4 rounds the edges,
/// 10 and up turns stair-steps into curves.
pub fn smooth(grid: &Grid, palette: &[Vec3], size: f64, soft: u32) -> Mesh {
    // colours blend best as square roots
    let palette: Vec<Vec3> = palette.iter().map(|c| c.map(f64::sqrt)).collect();
    let mut points: Vec<Vec3> = Vec::new();
    let mut joints: Vec<Joint> = Vec::new();
    let mut known = SpotMap::default();
    let mut quads: Vec<([u32; 4], usize)> = Vec::new();

    for cube in grid.cubes() {
        for face in &FACES {
            if grid.has(along(cube.at, face, 0, 0)) {
                continue;
            }
            // corners sit on a grid twice as fine
            let mut corner = |s, t| {
                let at = along(cube.at.map(|v| v * 2), face, s, t);
                *known.entry(key(at)).or_insert_with(|| {
                    points.push(at.map(|v| f64::from(v) / 2.0));
                    joints.push(Joint::default());
                    points.len() - 1
                }) as u32
            };
            for [s, t] in QUARTERS {
                let quad = [corner(s, t), corner(s + 1, t), corner(s + 1, t + 1), corner(s, t + 1)];
                quads.push((quad, cube.colour));
            }
        }
    }
    for &(quad, shade) in &quads {
        for k in 0..4 {
            let joint = &mut joints[quad[k] as usize];
            joint.link(quad[(k + 1) % 4]);
            joint.link(quad[(k + 3) % 4]);
            joint.shades.push(shade);
        }
    }

    // relax inwards, then push most of the way back so nothing gets thin
    for _ in 0..soft {
        relax(&mut points, &joints, 0.6);
        relax(&mut points, &joints, -0.5);
    }

    let normals = corner_normals(&points, &quads);
    let mut mesh = Mesh::default();
    for (quad, shade) in quads {
        for i in quad.map(|i| i as usize) {
            let colour = blend(&palette, &joints[i].shades, palette[shade]);
            mesh.corner(points[i].map(|v| v * size), normals[i], colour);
        }
        mesh.close_face([0, 1, 2, 0, 2, 3]);
    }
    mesh
}

/// Moves every corner towards the middle of its neighbours, or away when `amount` is negative.
fn relax(points: &mut [Vec3], joints: &[Joint], amount: f64) {
    let before = points.to_vec();
    for (i, joint) in joints.iter().enumerate() {
        let mut sum = [0.0; 3];
        for &j in joint.near() {
            for a in 0..3 {
                sum[a] += before[j as usize][a];
            }
        }
        for a in 0..3 {
            points[i][a] += (sum[a] / joint.count as f64 - before[i][a]) * amount;
        }
    }
}

/// One smooth normal per corner.
fn corner_normals(points: &[Vec3], quads: &[([u32; 4], usize)]) -> Vec<Vec3> {
    let mut normals = vec![[0.0; 3]; points.len()];
    let between = |a: u32, b: u32| -> Vec3 { std::array::from_fn(|k| points[b as usize][k] - points[a as usize][k]) };
    for ([a, b, c, d], _) in quads {
        let (u, v) = (between(*a, *c), between(*b, *d));
        let cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for i in [a, b, c, d] {
            for k in 0..3 {
                normals[*i as usize][k] += cross[k];
            }
        }
    }
    for normal in &mut normals {
        let length = normal.iter().map(|v| v * v).sum::<f64>().sqrt();
        if length > 0.0 {
            *normal = normal.map(|v| v / length);
        }
    }
    normals
}

/// The average of the shades that are close to `own`.
fn blend(palette: &[Vec3], shades: &[usize], own: Vec3) -> Vec3 {
    let mut sum = [0.0; 3];
    let mut count = 0.0;
    for shade in shades.iter().map(|&i| palette[i]) {
        if (0..3).all(|k| (shade[k] - own[k]).abs() < ALIKE) {
            for k in 0..3 {
                sum[k] += shade[k];
            }
            count += 1.0;
        }
    }
    sum.map(|v| (v / count).powi(2))
}

/// Hard cubes: hidden faces dropped, corners darkened where cubes meet.
pub fn plain(grid: &Grid, palette: &[Vec3], size: f64) -> Mesh {
    let mut mesh = Mesh::default();
    for cube in grid.cubes() {
        let grain = 0.94 + speckle(cube.at) * 0.12;
        for face in &FACES {
            if grid.has(along(cube.at, face, 0, 0)) {
                continue;
            }
            let light = CORNERS.map(|[s, t]| {
                let beside = |a, b| grid.has(along(cube.at, face, a, b));
                match (beside(s, 0), beside(0, t), beside(s, t)) {
                    (true, true, _) => 0.5,
                    (a, b, c) => 1.0 - f64::from(a as u8 + b as u8 + c as u8) * 0.15,
                }
            });
            for ([s, t], light) in CORNERS.into_iter().zip(light) {
                let offset = along([0; 3], face, s, t);
                let position = std::array::from_fn(|a| (f64::from(cube.at[a]) + f64::from(offset[a]) * 0.5) * size);
                let colour = palette[cube.colour].map(|v| v * grain * light);
                mesh.corner(position, face[0].map(f64::from), colour);
            }
            // split along the brighter diagonal, so the shading stays even
            mesh.close_face(if light[0] + light[2] > light[1] + light[3] { [0, 1, 2, 0, 2, 3] } else { [1, 2, 3, 1, 3, 0] });
        }
    }
    mesh
}

/// A steady random number from 0 to 1 for each spot. `rnd` in js/voxel.js is the same.
fn speckle([x, y, z]: Spot) -> f64 {
    let n = (f64::from(x) * 127.1 + f64::from(y) * 311.7 + f64::from(z) * 74.7).sin() * 43758.5453;
    n - n.floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    const RED: Vec3 = [0.8, 0.1, 0.1];
    const BLUE: Vec3 = [0.1, 0.1, 0.8];

    fn grid(cubes: &[(Spot, usize)]) -> Grid {
        Grid::from_cells(cubes.iter().map(|&(at, colour)| (at, Some(colour))))
    }

    #[test]
    fn hides_faces_between_cubes() {
        let pair = grid(&[([0, 0, 0], 0), ([1, 0, 0], 0)]);
        assert_eq!(plain(&pair, &[RED], 1.0).faces(), 10);
        assert_eq!(smooth(&pair, &[RED], 1.0, 4).faces(), 40);
    }

    #[test]
    fn smoothing_rounds_the_corners() {
        let mesh = smooth(&grid(&[([0, 0, 0], 0)]), &[RED], 1.0, 4);
        assert_eq!(mesh.triangles.len(), 24 * 6);
        let reach = |p: &[f32; 3]| p.iter().map(|v| v * v).sum::<f32>().sqrt();
        assert!(mesh.positions.iter().all(|p| reach(p) < 0.75f32.sqrt()));
        assert!(mesh.normals.iter().all(|n| (reach(n) - 1.0).abs() < 1e-5));
    }

    #[test]
    fn different_colours_keep_a_crisp_line() {
        let mesh = smooth(&grid(&[([0, 0, 0], 0), ([1, 0, 0], 1)]), &[RED, BLUE], 1.0, 4);
        let is = |c: &[f32; 3], want: Vec3| (0..3).all(|k| (f64::from(c[k]) - want[k]).abs() < 1e-6);
        assert!(mesh.colours.iter().all(|c| is(c, RED) || is(c, BLUE)));
    }

    #[test]
    fn nothing_in_nothing_out() {
        assert_eq!(smooth(&Grid::default(), &[], 1.0, 4).faces(), 0);
        assert_eq!(plain(&Grid::default(), &[], 1.0).faces(), 0);
    }
}
