var b = argument0 
var t = argument1
var grid = global.building_grid;

with b
{
    name = t;
       
    actor_name = ds_vlookup(grid,"name",t,"actor_name");
    
    actor_number = ds_vlookup(grid,"name",t,"actor_number");
    
    id_number = ds_vlookup(grid,"name",t,"id_number");
       
    res_add = real(ds_vlookup(grid,"name",t,"supply_add"));
    my_sprite =  ds_vlookup(grid,"name",t,"sprite");
    build_unit = ds_vlookup(grid,"name",t,"build_unit");
    build_rate = real(ds_vlookup(grid,"name",t,"build_time"));
    fire_rate =  real(ds_vlookup(grid,"name",t,"fire_rate"));
    bullet_name = ds_vlookup(grid,"name",t,"bullet_name");
    t_hp =  real(ds_vlookup(grid,"name",t,"hp"));
    is_gun = real(ds_vlookup(grid,"name",t,"is_gun"));
    radar_range = real(ds_vlookup(grid,"name",t,"radar_range"));
    targets = string(ds_vlookup(grid,"name",t,"targets"));
       
    enemy = determine_enemy_object(targets);
    
    explosion_size = real(ds_vlookup(grid,"name",t,"explosion_size"));
    explosion_time = real(ds_vlookup(grid,"name",t,"explosion_time"));
    
 
}