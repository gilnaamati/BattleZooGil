var brain = argument0

with brain
{
    current_master_mission = "fill planets with generators"
    
    if current_master_mission = "fill planets with generators"
    {
        if my_player.state = "on_planet"
        {
            var current_planet = my_player.current_pusher
            var empty_spaces = ds_map_find_value(current_planet.p_buildings,"0");
            if empty_spaces > 0
            {
                my_player.current_mission = "build on current planet";
                my_player.current_target = "generator";
                //break;
            }
            else 
            {
                var closest_d = 1000000000000000
                var d_list = jumpable_destination_list(current_planet);
                var target_p = current_planet;   
                for (var i=0; i<ds_list_size(d_list); i+=1)
                {
                    if set_path = -1
                    {
                        with ds_list_find_value(d_list,i)
                        {
                            if ds_map_find_value(p_buildings,"0") > 0
                            {
                                var d_to_p = point_distance(x,y,current_planet.x,current_planet.y);
                                if d_to_p < closest_d
                                {
                                    target_p = self.id;  
                                    if target_p != current_planet
                                    {
                                        brain.set_path = jump_path_between_planets(current_planet,target_p);   
                                    }                            
                                }
                            }                    
                        }
                    }  
                         
                    if set_path != -1
                    {
                        my_player.current_mission = "get to adjacent planet"
                        var current_step = ds_list_find_index(set_path,my_player.current_pusher)
                        var next_step_planet = ds_list_find_value(set_path,current_step+1)
                        trace (next_step_planet);
                        if is_undefined(next_step_planet) = false
                        {
                            my_player.current_target = next_step_planet// find_nearest_other_planet_surface(my_player.current_pusher);  
                        }
                        else
                        {
                             my_player.current_mission = "build on current planet";
                            my_player.current_target = "generator";
                            set_path = -1  
                        
                        }
                    }
                
                }
                          
            }
            
        } 
        
           
    
    }   

}



/*

with brain
{
    if my_player.state = "on_planet"
    {
        current_mission = "get to adjacent planet"
        var current_step = ds_list_find_index(test_d_path,my_player.current_pusher)
        var next_step_planet = ds_list_find_value(test_d_path,current_step+1)
        if next_step_planet != -1
        {
            current_target = next_step_planet// find_nearest_other_planet_surface(my_player.current_pusher);  
        }
        else
        {
        
        
            //current_mission = "none";
        }
    }
}

/*
 