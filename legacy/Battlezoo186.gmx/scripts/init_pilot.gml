m = argument0

     
with m
{
    current_mission = "none";
    current_target = -1;
    ai_player = false;
    actor_name = "pilot";
    actor_number = "4";
    id_number = "1";
    win_number = ds_map_find_value(global.game_data_map,"win_number");
    ship_pickup_radius = ds_map_find_value(global.game_data_map,"ship_pickup_radius");
    y_push_factor = ds_map_find_value(global.game_data_map,"y_push_factor");
    y_slow_down_factor = ds_map_find_value(global.game_data_map,"y_slow_down_factor");
    y_slow_down_addition = ds_map_find_value(global.game_data_map,"y_slow_down_addition");
    y_self_push_add = ds_map_find_value(global.game_data_map,"y_self_push_add");
    max_press_jump_time = ds_map_find_value(global.game_data_map,"max_press_jump_time");
    player_move_speed =  ds_map_find_value(global.game_data_map,"player_move_speed");
    player_space_move_speed =  ds_map_find_value(global.game_data_map,"player_space_move_speed");
    jump_angle_random_margin =  ds_map_find_value(global.game_data_map,"jump_angle_random_margin");
    prod_state = 0;
    prod_factor = 1;
    res_usage = 0;
    res_supply = 0;
    planets_conquered = 0;
    res_rate = ds_map_find_value(global.game_data_map,"res_rate");
    alarm[0] = 60;
    //current_building = B1_NAME;
    //current_sprite = B1_SPRITE;
    selected_building = 1
    temp_anim_active = false;
    frame = 0;
    prev_anim = "drop";
    current_anim = "drop";
    frame_reset = false;
    name = "pilot";
    in_structure = false;
    my_structure = self.id;
    hq_exists = false;
    digging = false;
    current_pusher = 0;
    x_vec = 0;
    y_vec = 0;
    x_new_vec = 0;
    y_new_vec = 0;
    push_factor = 0;
    new_push_factor = 0;
    state = "in_space"; //could be: on planet, jumping
    in_pull = false;
    my_ship = self.id;
    has_pull = false;
    //team = 1;
    jump_angle = image_angle;
    //push_angle = 0;
    self_moving = false;
    x_self_push = 0;
    y_self_push = 0;
    x_new_vec = 0;
    y_new_vec = 0;
    x_accel = 0;
    y_accel = 0;
    r_x_pos = x;
    r_y_pos = y;
    space_down_time = 0;
    jump_legal = false;
    
    drag = global.drag;
    weight = 1;
    //jet_accel = 1;
    
    right = false;
    left = false
    up = false;
    down = false;
    shoot = false;
    jump = false;
    shoot_pressed = false;
    jump_pressed = false;
    shoot_released = false;
    jump_released = false;
    //res_max = RES_MAX_START;
    res_max = ds_map_find_value(global.game_data_map,"res_max_start");
    //res_current = RES_START;
    res_current = ds_map_find_value(global.game_data_map,"res_start");
    
    image_xscale = PILOT_SCALE ;
    image_yscale = PILOT_SCALE ;
    //image_speed = 0
    //image_index = team;
    
    res_house = 0
    res_fly = 0
    res_fish = 0
    res_elephant = 0
    res_bird = 0
    res_octo = 0
    
     if team = 1
     {
        x_energy = 276 * global.gui_w;
        x_planets = 894 * global.gui_w
        x_max_r = 449 * global.gui_w;
        x_start_s = 151 * global.gui_w;
        x_prod = 376 * global.gui_w;
        f_factor = 1;
        align = fa_left;
        align2 = fa_right;
     }
        
     if team = 2
     {
         x_energy = 1648 * global.gui_w;
         x_planets = 1002 * global.gui_w
         x_max_r = 1471 * global.gui_w;
         x_start_s = 1770 * global.gui_w;
         x_prod = 1470 * global.gui_w;
         f_factor = -1;
         align = fa_right;
         align2 = fa_left;
     }
    
    y_reserves = 837 * global.gui_h;
    y_generates = 918 * global.gui_h;
    y_usage = 992 * global.gui_h;
    y_planets = 2 * global.gui_h; 
    ty_max_r = 857 * global.gui_h; 
    ty_added = 936 * global.gui_h; 
    y_start_s = 795 * global.gui_h;
    y_margin_s = 46 * global.gui_h;
    y_prod = 994 * global.gui_h;
        
    p_up = false;
    p_down =  false;
    p_left =  false;;
    p_right =  false;;
    p_jump =  false;;
    p_shoot =  false;;  
   
    
}