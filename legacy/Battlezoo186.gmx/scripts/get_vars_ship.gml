var ship = argument0;
var type = argument1;
var grid = global.ship_grid;

with ship
{
    
    view_ship_factor = VIEW_SHIP_FACTOR
   
    
    
    loaded = 1;
    my_pilot = -1;
    mass = 50;
    drag = global.drag;
    t_drag = TURN_DRAG;
    min_speed = MIN_SPEED;
    
    name = type;
   
    actor_name = ds_vlookup(grid,"name",type,"actor_name");
    
    actor_number = ds_vlookup(grid,"name",type,"actor_number");
    
    id_number = ds_vlookup(grid,"name",type,"id_number");
     
    targets = ds_vlookup(grid,"name",type,"targets");
    
    enemy = determine_enemy_object(targets);
       
    my_sprite = ds_vlookup(grid,"name",type,"sprite");
    
    radar_range = real(ds_vlookup(grid,"name",type,"radar_range"));
    
    fire_rate = real(ds_vlookup(grid,"name",type,"fire_rate"));
    
    bullet_name = ds_vlookup(grid,"name",type,"bullet_name");
    
    stop_distance = real(ds_vlookup(grid,"name",type,"stop_distance"));
    
    t_hp = real(ds_vlookup(grid,"name",type,"hp"));
    
    hp = t_hp;
    
    repair_rate = real(ds_vlookup(grid,"name",type,"repair_rate"));
    
    max_speed = real(ds_vlookup(grid,"name",type,"max_speed"));
    
    turn_speed = real(ds_vlookup(grid,"name",type,"turn_speed"));
    
    accel_speed = real(ds_vlookup(grid,"name",type,"accel_speed"));
    
    t_max_speed =  real(ds_vlookup(grid,"name",type,"turn_max_speed"));
    
    t_accel_speed =  real(ds_vlookup(grid,"name",type,"turn_accel_speed"));
    
    lifespan = real(ds_vlookup(grid,"name",type,"lifespan"));
    
    patrol_rate = real(ds_vlookup(grid,"name",type,"patrol_rate"));
    
    build_rate = real(ds_vlookup(grid,"name",type,"build_rate"));
    
    build_unit = ds_vlookup(grid,"name",type,"build_unit")
    
    max_loaded = real(ds_vlookup(grid,"name",type,"max_loaded"));
     
    explosion_size = real(ds_vlookup(grid,"name",type,"explosion_size"));
    explosion_time = real(ds_vlookup(grid,"name",type,"explosion_time"));
    
    patrol_range = real(ds_vlookup(grid,"name",type,"patrol_range"));
        
}