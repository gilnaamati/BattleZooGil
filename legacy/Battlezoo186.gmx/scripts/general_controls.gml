var m = argument0 //the player is the object of this script

my_team = m.team;

with m

    left = false;
    right = false;
    up = false;
    down = false
    shoot = false;
    jump = false;
    
    {
    
    if my_team = 1 //keys for teams. 
    {
        //k_up =  P1_UP //ord("R");
        //k_down = P1_DOWN //ord("F");
        //k_left = P1_LEFT//ord("D");
        //k_right = P1_RIGHT//ord("G");
        //k_shoot = P1_SHOOT//ord("W");
        //k_jump = P1_JUMP //ord("Q");
        
        k_up = ds_map_find_value(global.game_data_map,"p1_up");
        k_down = ds_map_find_value(global.game_data_map,"p1_down");
        k_left = ds_map_find_value(global.game_data_map,"p1_left");
        k_right = ds_map_find_value(global.game_data_map,"p1_right");
        k_shoot = ds_map_find_value(global.game_data_map,"p1_shoot");
        k_jump = ds_map_find_value(global.game_data_map,"p1_jump");
        
    }
    
    if my_team = 2
    {
        k_up = ds_map_find_value(global.game_data_map,"p2_up");
        k_down = ds_map_find_value(global.game_data_map,"p2_down");
        k_left = ds_map_find_value(global.game_data_map,"p2_left");
        k_right = ds_map_find_value(global.game_data_map,"p2_right");
        k_shoot = ds_map_find_value(global.game_data_map,"p2_shoot");
        k_jump = ds_map_find_value(global.game_data_map,"p2_jump");
    }
    
           
    if (keyboard_check(k_up))
        {
        up = true
        }
    
    if (keyboard_check(k_down))
        {
        down = true
        }
    
    if (keyboard_check(k_left))
        {
        left = true
        }
    
    if (keyboard_check(k_right))
        {
        right = true
        }
    
    if (keyboard_check(k_shoot))
        {
        shoot = true
        }
        
    if (keyboard_check(k_jump))
        {
        if name = "pilot"
            {
            jump = true
            }
        }      
    
    }
    
   
    if keyboard_check_released(k_shoot)
        {
        shoot_released = true;
        }
    else
        {
        shoot_released = false;
        }
        
   if keyboard_check_released(k_jump)
        {
        jump_released = true;
        }
    else
        {
        jump_released = false;
 
        }
    if keyboard_check_released(k_down)
        {
        down_released = true;
        }
    else
        {
        down_released = false;
 
        }
        
         
     
    if keyboard_check_pressed(k_shoot)
        {
        shoot_pressed = true;
        }
    else
        {
        shoot_pressed = false;
        }
        
   if keyboard_check_pressed(k_jump)
   
        {
        jump_pressed = true;
        }
        
    else
        {
        jump_pressed = false;
 
        }
      if keyboard_check_pressed(k_down)
        {
        down_pressed = true;
        }
        
    else
        {
        down_pressed = false;
 
        }
    
       
    
    
    
    
    
    
    
    
    
    
    
    
    
   
    
    