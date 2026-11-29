# 02 — Entity catalog ("beans")

All gameplay tuning lives in `datafiles/bz_data.txt` (CSV grids). Port this as JSON config — it's
already data-driven, which is great news for a rebuild.

## Building (bean: `BuildingDef`)
| name | cost | supply | hp | build_time (frames) | spawns | gun | sprite |
|---|---|---|---|---|---|---|---|
| generator | 20 | +3 | 1000 | 0 | – | – | house |
| eye_factory | 10 | −1 | 1000 | 180 | eye_ship | – | fly_factory |
| dog_factory | 40 | −4 | 1000 | 500 | dog_ship | – | fish_factory |
| turret | 60 | 0 | 1000 | 0 | – | turret_bullet, fire 80, range 800, air | elephant + gun_mount |
| bird_factory | 60 | −10 | 1000 | 700 | bird_ship | – | bird_factory |
| octo_factory | 120 | −40 | 1000 | 1200 | octo_ship | – | octo_factory |

## Ship (bean: `ShipDef`)
| name | hp | max_speed | accel | turn max | fire_rate | weapon | targets | radar | lifespan | carries |
|---|---|---|---|---|---|---|---|---|---|---|
| octo_fighter | 50 | 5 | 0.3 | 6 | 20 | fighter_bullet | all | 1000 | 500 | – |
| bird_ship | 150 | 4 | 0.5 | 5 | 130 | bird_bullet | ground | 4000 | 2500 | – |
| dog_ship | 250 | 7 | 0.3 | 3 | 35 | dog_bullet | all | 3000 | 1500 | – |
| eye_ship | 100 | 7 | 0.11 | 2.5 | 20 | eye_bullet | air | 1500 | 1000 | – |
| octo_ship | 600 | 1.8 | 0.11 | 1 | 180 | octo_bullet (laser) | all | 5000 | 3000 | launches 1 octo_fighter every 30 frames |

`max_loaded` = shots stored between reloads (octo 1, fighter 5, eye 10). Other fields: repair_rate, patrol_rate, patrol_range, stop_distance, explosion size/time.

## Bullet (bean: `BulletDef`)
| name | type | dmg | speed | lifespan | targets | notes |
|---|---|---|---|---|---|---|
| fighter_bullet | laser | 5 | 6 | 5 | air | short laser, range 80 |
| bird_bullet | missile | 20 | 10 | 200 | ground | splash radius 80, explosion 180 |
| dog_bullet | bullet | 50 | 6 | 180 | all | |
| eye_bullet | bullet | 30 | 6 | 25 | air | |
| octo_bullet | laser | 3/frame | – | 50 | all | beam range 600, wiggle/glow |
| turret_bullet | missile | 12 | 20 | 250 | air | homing (radar 250), splash 50 |

## Pilot (bean: `Pilot` / player)
team, state, res_current/res_max/res_rate, selected_building, my_ship, planets_conquered, input state.
Tuning: move 5, space steer 30, jump push 25 with decay, max hold 40f, pickup radius 80.

## Planet (bean: `Planet`)
x, y, size, max_building slots, building_arc (360/slots), team (0 neutral, 1, 2, 3 contested), mass 50, range 1000.

## Game config (bean: `GameConfig`)
planet_amount 16, planets_per_side 8, win_number 11, arena 6000×2000, res_start 100, res_max_start 100,
res_max_max 400, res_max_rate 0.4/s (code uses the macro, not the data file's 0.6), res_rate 1/s, drag 0.99, hit_test_interval 3, planets_min_space 300.

## Assets inventory
- 831 PNG frames, mostly the bunny pilot (4 anims × 2 colours, ~360 frames each colour — very heavy,
  could be atlased/reduced). ~30 other sprites, 1 space background, 7 bitmap fonts, 1 shader.
- 18 OGG sounds (jump, land, build, shoot, explosions ×3, per-unit created/fly/attack).
- Total raw assets ≈ 6.5 MB — tiny for web.
