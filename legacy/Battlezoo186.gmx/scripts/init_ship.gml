ship = argument0

with ship
{

p_left = false;
p_right = false;
p_down = false;
p_up = false;
p_shoot = false;
image_angle = 0;
direction = 0;


room_min_wrap = ds_map_find_value(global.game_data_map,"room_min_wrap")
wrap_is_on = ds_map_find_value(global.game_data_map,"wrap_is_on")
show_occupied_ship = ds_map_find_value(global.game_data_map,"show_occupied_ship")
state = "ready" //escaping, patrolling, attacking, assisting
//current_order = "free"; 

pickup_order_range = 500;
follow_order_range = 500;
follow_leave_range = 3000;
follow_leave_speed = 0.1;

team = 0
 
t_speed = 0;
c_count = 0;
 
x_patrol = 0;
y_patrol = 0;
 
pilot = "ai" //pilot data 
with_pilot = false;

tar = find_enemy(self.id,enemy);
a_tar = 0;
a_t_tar = 0;
alarm[0] = 1;
warp = max_speed;

    loaded = max_loaded;
    
    alarm[9] = lifespan;
    
    alarm[7] = patrol_rate;
    
    if build_rate > 0
    {
        alarm[8] = build_rate;
    }
    



}