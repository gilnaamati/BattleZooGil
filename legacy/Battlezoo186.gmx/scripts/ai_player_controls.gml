var m = argument0 //the player is the object of this script

var my_team = m.team;
//trace (m.name);

if m.name = "pilot" //this area is outside me to get the var my team.
{
    var my_team = m.team;
   
    
}
else if m.actor_name = "ship"
{
    var my_team = m.my_pilot.team;
  
}

with m   
{  
    
    left_pressed = false;
    right_pressed = false;
    down_pressed = false
    up_pressed = false;
    shoot_pressed = false;
    jump_pressed = false;
    
    left_released = false;
    right_released = false;
    down_released = false
    up_released = false;
    shoot_released = false;
    jump_released = false;
    
    if current_mission = "none"
    {
       get_mission(my_brain); 
    
    }
    
    if current_mission = "build on current planet"
    {
        if dig_legal_check(self.id)
        {
            shoot = true;
            left = false;
            right = false;
        }
        else
        {
            shoot = false;
            right = true;
        }
        
        if ds_map_find_value(current_pusher.p_buildings,"0") = 0
        {
            shoot = false;
            right = false;
            left = false;
            current_mission = "none"
        }
               
    
    }
    
    if current_mission = "get to jumpable destination"
    {
        
    
    
    }
    
    
    if current_mission = "get to adjacent planet"
    {
        if state = "on_planet" 
        {
                          
            var c_planet = current_pusher;
            
            if c_planet != current_target
            {
                var n_planet = current_target //find_nearest_other_planet(c_planet);
                var a_planet = point_direction(c_planet.x,c_planet.y,n_planet.x,n_planet.y) //angled to nearest planet
                var a_pp = point_direction(c_planet.x,c_planet.y,x,y); //angle planet to player
                var a_ppp = compare_angles(a_planet,a_pp);
                
                if abs(a_ppp) > 3
                {
                    if a_ppp < 0
                    {
                        left = true;
                        right = false;
                    }
                    else if a_ppp >= 0
                    {
                        right = true;
                        left = false;
                    }   
                }
                else
                {   
                    right = false;
                    left = false;
                    jump = true
                }
            }
            else
            {
                jump = false;
                current_mission = "none";
            }
        }
    }    
    
    if jump = true && p_jump = false jump_pressed = true;
    if shoot = true && p_shoot = false shoot_pressed = true;
    if up = true && p_up = false up_pressed = true;
    if down = true && p_down = false down_pressed = true;
    if left = true && p_left = false left_pressed = true;
    if right = true && p_right = false right_pressed = true;
    
    if jump = false && p_jump = true jump_released = true;
    if shoot = false && p_shoot = true shoot_released = true;
    if up = false && p_up = true up_released = true;
    if down = false && p_down = true down_released = true;
    if left = false && p_left = true left_released = true;
    if right = false && p_right = true right_released = true;
            
         
}

    