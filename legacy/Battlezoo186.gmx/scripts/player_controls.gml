var m = argument0 //the player is the object of this script

var my_team = m.team;
//trace (m.name);

if m.actor_name = "pilot" //this area is outside me to get the var my team.
{
    var my_team = m.team;
   
    
}
else if m.actor_name = "ship"
{
    var my_team = m.my_pilot.team;
    
}

   // var gp_u = //gp_shoulderlb;
   // var gp_d = //gp_shoulderrb;
    var gp_l = gp_padl;
    var gp_r = gp_padr;
    var gp_l2 = gp_padu;
    var gp_r2 = gp_padd;
    var gp_s = gp_face3;//gp_shoulderrb//gp_face3;
    var gp_j = gp_shoulderlb//gp_face1;
    var h_axisr = gamepad_axis_value(my_team-1, gp_axislh);
    var v_axisr = gamepad_axis_value(my_team-1, gp_axislv);
    var h_axisl =  gamepad_axis_value(my_team-1, gp_axisrh);
    var v_axisl =  gamepad_axis_value(my_team-1, gp_axisrv);  
    var stick_angle_r = point_direction(0,0,h_axisr,v_axisr);
    var stick_angle_l = point_direction(0,0,h_axisl,v_axisl);

with m   
{   
    
    if my_team = 1 //keys for teams. 
    {      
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
    
           
    up = (keyboard_check(k_up))
           
    down =  (keyboard_check(k_down))
    
    left = (keyboard_check(k_left))
    
    right = (keyboard_check(k_right))
       
    shoot = (keyboard_check(k_shoot))
        
   jump =  (keyboard_check(k_jump))
           
  
    shoot_released = keyboard_check_released(k_shoot)
   
    jump_released = keyboard_check_released(k_jump)       
  
    down_released = keyboard_check_released(k_down)
 
    up_released = keyboard_check_released(k_up)
    
    left_released = keyboard_check_released(k_left)
    
    right_released = keyboard_check_released(k_right)
    
    
    shoot_pressed = keyboard_check_pressed(k_shoot)
   
    jump_pressed = keyboard_check_pressed(k_jump)       
  
    down_pressed = keyboard_check_pressed(k_down)
 
    up_pressed = keyboard_check_pressed(k_up)
    
    left_pressed = keyboard_check_pressed(k_left)
    
    right_pressed = keyboard_check_pressed(k_right)
 
    if global.gp[team - 1] = true
    {
        // up = gamepad_button_check(team-1,gp_u)
               
       // down =  gamepad_button_check(team-1,gp_d)
           
        shoot = (gamepad_button_check(team-1,gp_s))
            
       jump =  (gamepad_button_check(team-1,gp_j))
               
      
        shoot_released = gamepad_button_check_released(team-1,gp_s)
       
        jump_released = gamepad_button_check_released(team-1,gp_j)       
      
       // down_released = gamepad_button_check_released(team-1,gp_d)
     
      //  up_released = gamepad_button_check_released(team-1,gp_u)
        
        if actor_name = "ship"
        {
                var angle_dif = compare_angles(stick_angle_l,image_angle);
                
                if abs(h_axisl) > 0.5 || abs(v_axisl) > 0.5
                {
                    
                    up = true;
                      
                    if angle_dif > 5 
                    {
                        var s_right = true;
                        var s_left = false;
                    } 
                    else if angle_dif < -5
                    {
                        var s_left = true;
                        var s_right = false;
                    }
                    else
                    {
                        var s_left = false;
                        var s_right = false;
                    }
                    
                 
                        left = s_left;
                      right = s_right;          
                   
                }
                else
                {
                    left = false;
                    right = false;
                    up = false;
                }
        }
         
        if actor_name = "pilot" 
        {
            if state = "on_planet"
            {
                var p = current_pusher
             
            }
            else 
            {
                var p = nearest_planet_surface(self.id);
            }    
            
                if abs(v_axisl) > 0.5
                {
                   
                        
                        if v_axisl < 0 up = true else up = false;
                 
                        if v_axisl > 0 down = true else down = false;
                    
                    
                
                }
                else
                {
                    down = false;
                    up = false;
                }
                
                
            
               
                if abs(h_axisl) > 0.5 || abs(v_axisl) > 0.5
                {
                      
                    var angle_from_planet = point_direction(p.x,p.y,x,y);
                    var angle_dif = compare_angles(stick_angle_l,angle_from_planet);
                    if angle_dif > 5 
                    {
                        var s_right = true;
                        var s_left = false;
                    } 
                    else if angle_dif < -5
                    {
                        var s_left = true;
                        var s_right = false;
                    }
                    else
                    {
                        var s_left = false;
                        var s_right = false;
                    }
                    
                    if p_right = false && p_left = false
                    {
                        if p_right = false left = s_left;
                      if p_left = false right = s_right;
                    }
                    else
                    {
                        left = p_left;
                        right = p_right
                    
                    }            
                   
                }
           
        }
    
        
        shoot_pressed = gamepad_button_check_pressed(team-1,gp_s)
       
        jump_pressed = gamepad_button_check_pressed(team-1,gp_j)       
      
        if p_down = false && down = true
        {
            down_pressed = true;
        }
        else
        {
            down_pressed = false;
        }
        
        
         if p_up = false && up = true
        {
            up_pressed = true;
        }
        else
        {
            up_pressed = false;
        }
        
     
     
    }   
        
}

    