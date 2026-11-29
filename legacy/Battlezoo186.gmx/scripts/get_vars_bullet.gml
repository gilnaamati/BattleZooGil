var bullet = argument0;
var bullet_name = argument1;
var grid = global.bullet_grid

with bullet
{
    
    actor_name = ds_vlookup(grid,"name",bullet_name,"actor_name");
    
    actor_number = ds_vlookup(grid,"name",bullet_name,"actor_number");
    
    id_number = ds_vlookup(grid,"name",bullet_name,"id_number");


    damage = real(ds_vlookup(grid,"name",bullet_name,"damage"));
    lifespan = real(ds_vlookup(grid,"name",bullet_name,"lifespan"))
    alarm[0] = lifespan;
    speed = real(ds_vlookup(grid,"name",bullet_name,"speed"))
    targets = ds_vlookup(grid,"name",bullet_name,"targets")
    enemy = determine_enemy_object(targets);
    my_sprite = ds_vlookup(grid,"name",bullet_name,"sprite")
    radius = real (ds_vlookup(grid,"name",bullet_name,"radius"))
    laser_spread = real (ds_vlookup(grid,"name",bullet_name,"laser_spread"))
    spread = laser_spread;
    radar_range = real (ds_vlookup(grid,"name",bullet_name,"radar_range"))
    explosion_size = real (ds_vlookup(grid,"name",bullet_name,"explosion_size"))
    explosion_time = real (ds_vlookup(grid,"name",bullet_name,"explosion_time"))
   
    type = ds_vlookup(grid,"name",bullet_name,"type")
    name = ds_vlookup(grid,"name",bullet_name,"type")
    
    laser_radius = real (ds_vlookup(grid,"name",bullet_name,"laser_radius"))
    laser_wiggle = real (ds_vlookup(grid,"name",bullet_name,"laser_wiggle"))
    wiggle = laser_wiggle;
    laser_glow = real (ds_vlookup(grid,"name",bullet_name,"laser_glow"))
    glow = laser_glow;
    laser_range = real (ds_vlookup(grid,"name",bullet_name,"laser_range"))
    
}