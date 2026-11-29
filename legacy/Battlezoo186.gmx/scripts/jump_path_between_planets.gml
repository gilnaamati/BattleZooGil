var p_1 = argument0;
var p_2 = argument1;

var d_list = jumpable_destination_list(p_1);
ds_list_add(d_list,p_1);
var d_list_size = ds_list_size(d_list);
var count = 0;
var chosen_list = ds_list_create();
var dead_list = ds_list_create();
  var step_list = ds_list_create();
ds_list_add(chosen_list,p_2);
var path_found = false;
if ds_list_find_index(d_list,p_2) != -1
{
    while path_found = false && count < 200
    {
        count += 1;
        for (var i = 0; i < ds_list_size(d_list); i+= 1)
        {
            var chosen_list_size = ds_list_size(chosen_list);
            with ds_list_find_value(d_list,i)
            {   
                var chosen_adjacent = false;
                for (var o = 0; o < ds_list_size(adjacent_planet_list); o+= 1)  
                {
                    var p = ds_list_find_value(adjacent_planet_list,o);
                    if ds_list_find_index(chosen_list,p) != -1
                    {
                        chosen_adjacent = true;
                    }                              
                }                 
                if chosen_adjacent = true
                {
                    if ds_list_find_index(chosen_list,self.id) = -1
                    {
                        ds_list_add(chosen_list,self.id);
                    }
                
                     var chosen_list_size = ds_list_size(chosen_list);
                }
            }        
        }  
        var chosen_list_size = ds_list_size(chosen_list);
        var p_1_index = ds_list_find_index(chosen_list,p_1);
        if ds_list_find_index(chosen_list,p_1) != -1
        {
            
            path_found = true;
        }

    }
    
    count = 0
    var path_set = false;
    var current_step = p_1;
  
    ds_list_add(step_list,current_step);
    while path_set = false && count < 100
    {
        count += 1
        for (i = 0; i< ds_list_size(chosen_list); i+=1)
        {
        
            current_check = ds_list_find_value(chosen_list,i);
            if ds_list_find_index(current_step.adjacent_planet_list,current_check) != -1
            {
                if ds_list_find_index(step_list,current_check) = -1
                {
                    ds_list_add(step_list,current_check);
                    i = ds_list_size(chosen_list)
                    current_step = current_check;
                }
                              
            }
            if current_step = p_2
            {
                path_set = true;
            }        
        }    
    }

}

return step_list;